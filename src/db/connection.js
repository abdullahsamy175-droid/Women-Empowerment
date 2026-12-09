const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

// DATABASE_URL like mysql://root:@localhost:3306/women_platform (XAMPP's root has no password by default)
const options = {
  uri: process.env.DATABASE_URL,
  decimalNumbers: true, // DECIMAL (prices, totals, ratings) as numbers, not strings
  dateStrings: true, // DATE / DATETIME as text ('2026-12-01'), not timezone-shifted JS Dates
  // BOOLEAN columns are TINYINT(1) in MySQL: return them as true/false instead of 1/0
  typeCast: (field, next) => {
    if (field.type !== 'TINY' || field.length !== 1) return next();
    const v = field.string();
    return v === null ? null : v === '1';
  },
};

const pool = mysql.createPool(options);

// This computer's UTC offset, e.g. '+02:00'. Dates are stored as plain local times (no zone), so NOW() and
// CURRENT_TIMESTAMP must use the same clock as the times people type in (e.g. an estimated delivery time).
function localOffset() {
  const m = -new Date().getTimezoneOffset();
  const pad = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  return `${m < 0 ? '-' : '+'}${pad(m / 60)}:${pad(m % 60)}`;
}

// Strict mode on every connection: bad values (text in a number column, too-long text) are errors, not silently changed.
pool.on('connection', (conn) => {
  conn.query("SET SESSION sql_mode = 'STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION'");
  conn.query('SET SESSION time_zone = ?', [localOffset()]);
});

// Runs a .sql file from this folder (several statements at once).
async function runFile(name) {
  const conn = await mysql.createConnection({ ...options, multipleStatements: true });
  try {
    await conn.query('SET SESSION time_zone = ?', [localOffset()]);
    await conn.query(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  } finally {
    await conn.end();
  }
}

// Creates tables, and brings databases made by older versions up to date.
async function init() {
  await runFile('schema.sql');
  for (const t of ['food_items', 'craft_items', 'domestic_services']) {
    const [col] = await pool.query(`SHOW COLUMNS FROM ${t} LIKE 'image_url'`);
    if (!col.length) await pool.query(`ALTER TABLE ${t} ADD COLUMN image_url VARCHAR(255)`);
  }
  // Databases made before admins could suspend a provider.
  const [[status]] = await pool.query("SHOW COLUMNS FROM service_providers LIKE 'verification_status'");
  if (!status.Type.includes('suspended')) {
    await pool.query("ALTER TABLE service_providers MODIFY verification_status ENUM('pending', 'accepted', 'rejected', 'suspended') NOT NULL DEFAULT 'pending'");
  }
  // Databases made before the delivery steps: add 'out_for_delivery', the estimated time,
  // and a 'pending' history row (placed) for orders that have none.
  const [[orderStatus]] = await pool.query("SHOW COLUMNS FROM orders LIKE 'status'");
  if (!orderStatus.Type.includes('out_for_delivery')) {
    await pool.query("ALTER TABLE orders MODIFY status ENUM('pending', 'accepted', 'in_progress', 'out_for_delivery', 'completed', 'cancelled') NOT NULL DEFAULT 'pending'");
  }
  const [eta] = await pool.query("SHOW COLUMNS FROM orders LIKE 'estimated_delivery'");
  if (!eta.length) await pool.query('ALTER TABLE orders ADD COLUMN estimated_delivery DATETIME AFTER order_date');
  await pool.query(`INSERT INTO order_status_history (order_id, status, changed_at)
    SELECT o.order_id, 'pending', o.order_date FROM orders o
    WHERE NOT EXISTS (SELECT 1 FROM order_status_history h WHERE h.order_id = o.order_id)`);
}

// Shortcuts used by the models. Pass `db` to run inside a transaction.
//   query: SELECT → rows; INSERT/UPDATE/DELETE → { insertId, affectedRows }
//   one:   first row or undefined
const query = async (sql, params, db = pool) => (await db.query(sql, params))[0];
const one = async (sql, params, db = pool) => (await query(sql, params, db))[0];

// Runs fn(connection) inside a transaction; any error rolls everything back.
async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// An error the error handler turns into this HTTP status + message.
const httpError = (status, message) => Object.assign(new Error(message), { status });

module.exports = { pool, init, runFile, query, one, transaction, httpError };
