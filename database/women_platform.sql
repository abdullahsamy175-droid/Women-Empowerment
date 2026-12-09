-- Women Empowerment Platform: database for XAMPP (phpMyAdmin / MySQL / MariaDB)
--
-- How to import:
--   1. Start Apache and MySQL in the XAMPP Control Panel.
--   2. Open http://localhost/phpmyadmin -> "Import" tab -> choose this file -> "Import" (or "Go").
--   This creates the database `women_platform`, its 16 tables and demo data.
--   Every demo account's password is: password123
--
-- Importing again deletes the whole database and creates it fresh (all existing data is lost).
-- Generated from src/db/schema.sql + src/db/seed.sql.

DROP DATABASE IF EXISTS women_platform;
CREATE DATABASE IF NOT EXISTS women_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE women_platform;

-- MySQL / MariaDB (XAMPP) schema. Tables follow the ERD (docs/requirements.md §7).
-- Runs on every server start; IF NOT EXISTS makes it safe to re-run.

CREATE TABLE IF NOT EXISTS users (
  user_id      INT AUTO_INCREMENT PRIMARY KEY,
  full_name    VARCHAR(100) NOT NULL CHECK (full_name <> ''),
  email        VARCHAR(191) NOT NULL UNIQUE CHECK (email REGEXP '^[^ @]+@[^ @]+[.][^ @]+$'),
  password     VARCHAR(255) NOT NULL, -- bcrypt hash, never returned by the API
  phone_number VARCHAR(30),
  user_type    ENUM('customer', 'provider', 'admin') NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS customers (
  customer_id    INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL UNIQUE,
  loyalty_points INT NOT NULL DEFAULT 0 CHECK (loyalty_points >= 0),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS service_providers (
  provider_id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id             INT NOT NULL UNIQUE,
  store_name          VARCHAR(150) NOT NULL CHECK (store_name <> ''),
  national_id         VARCHAR(30) UNIQUE,
  rating              DECIMAL(2, 1) NOT NULL DEFAULT 0, -- average of reviews, kept in sync by the reviews route
  verification_status ENUM('pending', 'accepted', 'rejected', 'suspended') NOT NULL DEFAULT 'pending',
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS verification_documents (
  document_id   INT AUTO_INCREMENT PRIMARY KEY,
  provider_id   INT NOT NULL,
  document_type ENUM('id_card', 'criminal_record', 'birth_certificate') NOT NULL,
  file_url      VARCHAR(500) NOT NULL,
  uploaded_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES service_providers(provider_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_addresses (
  address_id      INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT NOT NULL,
  street_address  VARCHAR(255) NOT NULL,
  city            VARCHAR(100) NOT NULL,
  district        VARCHAR(100),
  building_number VARCHAR(20),
  floor           VARCHAR(20),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS categories (
  category_id        INT AUTO_INCREMENT PRIMARY KEY,
  category_name      VARCHAR(100) NOT NULL UNIQUE,
  description        TEXT,
  parent_category_id INT,
  FOREIGN KEY (parent_category_id) REFERENCES categories(category_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS food_items (
  food_item_id         INT AUTO_INCREMENT PRIMARY KEY,
  provider_id          INT NOT NULL,
  category_id          INT,
  title                VARCHAR(150) NOT NULL CHECK (title <> ''),
  description          TEXT,
  price                DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
  stock_quantity       INT CHECK (stock_quantity >= 0), -- NULL = made to order, no stock limit
  is_available         BOOLEAN NOT NULL DEFAULT TRUE,
  preparation_time_min INT CHECK (preparation_time_min > 0),
  nutrition_facts      TEXT,
  image_url VARCHAR(255),
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES service_providers(provider_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS craft_items (
  craft_item_id  INT AUTO_INCREMENT PRIMARY KEY,
  provider_id    INT NOT NULL,
  category_id    INT,
  title          VARCHAR(150) NOT NULL CHECK (title <> ''),
  description    TEXT,
  price          DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
  stock_quantity INT CHECK (stock_quantity >= 0), -- NULL = made to order, no stock limit
  customizable   BOOLEAN NOT NULL DEFAULT FALSE,
  material_used  VARCHAR(150),
  image_url VARCHAR(255),
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES service_providers(provider_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS domestic_services (
  service_id   INT AUTO_INCREMENT PRIMARY KEY,
  provider_id  INT NOT NULL,
  category_id  INT,
  title        VARCHAR(150) NOT NULL CHECK (title <> ''),
  description  TEXT,
  hourly_rate  DECIMAL(10, 2) NOT NULL CHECK (hourly_rate >= 0),
  hours_needed DECIMAL(4, 1) NOT NULL DEFAULT 1 CHECK (hours_needed > 0),
  image_url VARCHAR(255),
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES service_providers(provider_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS appointment_slots (
  slot_id    INT AUTO_INCREMENT PRIMARY KEY,
  service_id INT NOT NULL,
  slot_date  DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL,
  is_booked  BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (end_time > start_time),
  FOREIGN KEY (service_id) REFERENCES domestic_services(service_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS orders (
  order_id            INT AUTO_INCREMENT PRIMARY KEY,
  customer_id         INT NOT NULL,
  provider_id         INT NOT NULL,
  delivery_address_id INT,
  special_instruction TEXT,
  -- pending → accepted → in_progress (preparing) → out_for_delivery (food/craft only) → completed, or cancelled
  status              ENUM('pending', 'accepted', 'in_progress', 'out_for_delivery', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  sub_total_amount    DECIMAL(10, 2) NOT NULL,
  delivery_fee        DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total_amount        DECIMAL(10, 2) NOT NULL,
  order_date          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estimated_delivery  DATETIME, -- when the provider expects to deliver (or finish the service)
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE,
  FOREIGN KEY (provider_id) REFERENCES service_providers(provider_id) ON DELETE CASCADE,
  FOREIGN KEY (delivery_address_id) REFERENCES user_addresses(address_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Every step an order went through, who moved it there and when. The first row is 'pending' (order placed).
CREATE TABLE IF NOT EXISTS order_status_history (
  history_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id   INT NOT NULL,
  status     ENUM('pending', 'accepted', 'in_progress', 'out_for_delivery', 'completed', 'cancelled') NOT NULL,
  changed_by INT, -- user who made the change; NULL if that account was deleted
  note       VARCHAR(255), -- e.g. why it was cancelled
  changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (order_id, changed_at),
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One line of an order: exactly one of food / craft / service, matching item_type.
-- The item ids become NULL if the item is later deleted; prices stay, so order history survives.
CREATE TABLE IF NOT EXISTS order_items (
  order_item_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT NOT NULL,
  item_type     ENUM('food', 'craft', 'service') NOT NULL,
  food_item_id  INT,
  craft_item_id INT,
  service_id    INT,
  slot_id       INT, -- booked slot, for services
  unit_price    DECIMAL(10, 2) NOT NULL,
  quantity      INT NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  sub_total     DECIMAL(10, 2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  FOREIGN KEY (food_item_id) REFERENCES food_items(food_item_id) ON DELETE SET NULL,
  FOREIGN KEY (craft_item_id) REFERENCES craft_items(craft_item_id) ON DELETE SET NULL,
  FOREIGN KEY (service_id) REFERENCES domestic_services(service_id) ON DELETE SET NULL,
  FOREIGN KEY (slot_id) REFERENCES appointment_slots(slot_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payment_transactions (
  transaction_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id       INT NOT NULL,
  user_id        INT NOT NULL,
  amount         DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
  payment_method ENUM('cash', 'card') NOT NULL,
  payment_status ENUM('pending', 'success', 'failed') NOT NULL DEFAULT 'pending',
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reviews (
  review_id   INT AUTO_INCREMENT PRIMARY KEY,
  order_id    INT NOT NULL UNIQUE, -- one review per order
  customer_id INT NOT NULL,
  provider_id INT NOT NULL,
  rating      INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE,
  FOREIGN KEY (provider_id) REFERENCES service_providers(provider_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS chat_conversations (
  conversation_id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id     INT NOT NULL,
  provider_id     INT NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_message_at DATETIME,
  UNIQUE (customer_id, provider_id),
  FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE,
  FOREIGN KEY (provider_id) REFERENCES service_providers(provider_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS chat_messages (
  message_id      INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  sender_id       INT NOT NULL,
  message_text    TEXT NOT NULL CHECK (message_text <> ''),
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  sent_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES chat_conversations(conversation_id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Starting categories from the project scope; admins can add more.
INSERT IGNORE INTO categories (category_name, description) VALUES
  ('Homemade Food', 'Homemade meals and desserts'),
  ('Handmade Products', 'Crafts and handmade items'),
  ('Household Services', 'Cleaning and other services at home');

-- Demo data. WARNING: wipes every table first, then fills them. Run with: npm run seed
-- Every account's password is: password123

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE chat_messages; TRUNCATE TABLE chat_conversations; TRUNCATE TABLE reviews;
TRUNCATE TABLE payment_transactions; TRUNCATE TABLE order_status_history; TRUNCATE TABLE order_items; TRUNCATE TABLE orders;
TRUNCATE TABLE appointment_slots; TRUNCATE TABLE domestic_services; TRUNCATE TABLE craft_items;
TRUNCATE TABLE food_items; TRUNCATE TABLE categories; TRUNCATE TABLE user_addresses;
TRUNCATE TABLE verification_documents; TRUNCATE TABLE service_providers; TRUNCATE TABLE customers;
TRUNCATE TABLE users;
SET FOREIGN_KEY_CHECKS = 1;

-- Users: 1 admin, 4 providers (users 2-4 accepted, 9 pending), 4 customers (users 5-8)
INSERT INTO users (full_name, email, password, phone_number, user_type) VALUES
  ('Site Admin',    'admin@example.com', '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01000000000', 'admin'),
  ('Mona Ali',      'mona@example.com',  '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01011111111', 'provider'),
  ('Hoda Mahmoud',  'hoda@example.com',  '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01022222222', 'provider'),
  ('Salma Youssef', 'salma@example.com', '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01033333333', 'provider'),
  ('Sara Hassan',   'sara@example.com',  '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01144444444', 'customer'),
  ('Omar Khaled',   'omar@example.com',  '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01155555555', 'customer'),
  ('Laila Adel',    'laila@example.com', '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01166666666', 'customer'),
  ('Karim Fathy',   'karim@example.com', '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01177777777', 'customer'),
  ('Nour Samir',    'nour@example.com',  '$2b$10$SwooKBNYTmLCe84//FsAvOtENzZT.Jwv53B8XAnqagMhhXl5uMda.', '01288888888', 'provider');

INSERT INTO customers (user_id, loyalty_points) VALUES (5, 44), (6, 22), (7, 40), (8, 0);

INSERT INTO service_providers (user_id, store_name, national_id, rating, verification_status) VALUES
  (2, 'Mona''s Kitchen',       '29001011234567', 5.0, 'accepted'),
  (3, 'Hoda Handmade',         '29102021234567', 0,   'accepted'),
  (4, 'Salma Home Services',   '28803031234567', 4.0, 'accepted'),
  (9, 'Nour Sweets',           '29504041234567', 0,   'pending');

INSERT INTO verification_documents (provider_id, document_type, file_url) VALUES
  (1, 'id_card',         'https://example.com/docs/mona-id.jpg'),
  (1, 'criminal_record', 'https://example.com/docs/mona-record.pdf'),
  (2, 'id_card',         'https://example.com/docs/hoda-id.jpg'),
  (3, 'id_card',         'https://example.com/docs/salma-id.jpg'),
  (3, 'criminal_record', 'https://example.com/docs/salma-record.pdf'),
  (4, 'id_card',         'https://example.com/docs/nour-id.jpg');

INSERT INTO user_addresses (user_id, street_address, city, district, building_number, floor) VALUES
  (5, '12 Nile Street',        'Cairo',      'Maadi',      '12', '3'),
  (6, '45 Tahrir Street',      'Giza',       'Dokki',      '45', '7'),
  (7, '8 El Horreya Road',     'Alexandria', 'Sporting',   '8',  '2'),
  (8, '21 Abbas El Akkad St',  'Cairo',      'Nasr City',  '21', '5');

INSERT INTO categories (category_name, description, parent_category_id) VALUES
  ('Homemade Food',      'Homemade meals and desserts',          NULL),
  ('Handmade Products',  'Crafts and handmade items',            NULL),
  ('Household Services', 'Cleaning and other services at home',  NULL),
  ('Cakes & Desserts',   'Cakes, sweets and oriental desserts',  1),
  ('Main Dishes',        'Traditional home-cooked meals',        1),
  ('Knitting & Crochet', 'Bags, blankets, toys and clothes',     2),
  ('Accessories',        'Jewelry and small gifts',              2),
  ('Cleaning',           'Apartment, kitchen and window cleaning', 3),
  ('Laundry & Ironing',  'Ironing, folding and putting away',    3),
  ('Pickles & Jams',     'Homemade jams, pickles and preserves', 1),
  ('Breads & Pastries',  'Baladi bread, feteer and breakfast',   1),
  ('Cooking & Catering', 'Cooking help and lessons at home',     3);

-- Every product belongs to one store only; no two stores offer the same thing.
--   Mona's Kitchen      = home-cooked meals + cooking services
--   Nour Sweets         = nothing yet: she is waiting for an admin, and adds her products after she is accepted
--   Hoda Handmade       = crochet, knitting and beadwork + homemade jams and pickles
--   Salma Home Services = cleaning and ironing services + breakfast breads
-- stock_quantity NULL = made to order
INSERT INTO food_items (provider_id, category_id, title, description, price, stock_quantity, is_available, preparation_time_min, nutrition_facts) VALUES
  (1, 5, 'Molokhia with rice',     'Family meal for 4 with chicken',                                  90, NULL, true,  90,  '600 kcal per portion'),
  (1, 5, 'Koshari family box',     'Rice, lentils, pasta and chickpeas with crispy onions and spicy tomato sauce, serves 4', 110, 10, true, 60, '700 kcal per portion'),
  (1, 5, 'Macarona bechamel tray', 'Baked pasta with spiced minced beef and creamy bechamel, serves 6', 160, 3,   true,  120, '650 kcal per portion'),
  (1, 5, 'Kousa mahshi',           'Zucchini stuffed with herbed rice in tomato sauce, 1kg',          130, 0,    true,  150, '300 kcal per portion'),
  (1, 5, 'Stuffed vine leaves',    'Mahshi warak enab with lemon, 1kg',                               140, NULL, true,  150, '320 kcal per portion'),
  (1, 5, 'Hawawshi',               'Baladi bread stuffed with spiced minced beef, 2 pieces',           70, NULL, false, 45,  '550 kcal per piece'),
  (2, 10, 'Strawberry jam',        'Homemade strawberry jam, 3 jars of 350g',                        95, 8,    true,  60,  '50 kcal per spoon'),
  (2, 10, 'Pickled red cabbage',   'Crunchy pickled red cabbage with garlic, 2 jars',                 65, 6,    true,  30,  '20 kcal per serving'),
  (3, 11, 'Feteer meshaltet',      'Flaky layered feteer with ghee, served with honey and cheese',    120, NULL, true, 60,  '500 kcal per quarter'),
  (3, 11, 'Foul and baladi bread breakfast', 'Slow-cooked foul medames with 4 fresh baladi loaves, serves 2', 75, NULL, true, 40, '450 kcal per portion');

INSERT INTO craft_items (provider_id, category_id, title, description, price, stock_quantity, customizable, material_used) VALUES
  (2, 6, 'Knitted tote bag',       'Hand-knitted shoulder bag',                       200, 2,    true,  'Cotton yarn'),
  (2, 6, 'Crochet blanket',        'Baby blanket, 80×100 cm',                         450, 1,    true,  'Soft acrylic yarn'),
  (2, 7, 'Beaded bracelet',        'Made to order in your colors',                     60, NULL, true,  'Glass beads'),
  (2, 6, 'Crochet cake cover',     'Handmade cover for cake trays',                    80, NULL, true,  'Cotton yarn'),
  (2, 6, 'Amigurumi cat',          'Crocheted toy cat with a hat and bow, about 20 cm', 150, 4,  true,  'Acrylic yarn and safety eyes'),
  (2, 7, 'Beaded flower earrings', 'Hand-beaded flower and strawberry drop earrings',  120, 5,    false, 'Glass beads and crystals');

INSERT INTO domestic_services (provider_id, category_id, title, description, hourly_rate, hours_needed) VALUES
  (3, 8, 'Full apartment cleaning',        'Up to 3 rooms, including bathrooms',                     100, 4),
  (3, 8, 'Kitchen deep clean',             'Cabinets, oven and fridge',                              120, 2),
  (3, 8, 'Kitchen cleaning after parties', 'Dishes, counters and floor',                              80, 3),
  (3, 9, 'Ironing and folding',            'Up to 30 pieces ironed, folded and put away',             60, 2),
  (3, 8, 'Window and balcony cleaning',    'Windows inside and out, balcony floor and railings',      90, 2),
  (1, 12, 'Home cooking lesson',           'Learn to cook two Egyptian dishes in your own kitchen',  150, 2),
  (1, 12, 'Party cooking at your home',    'Mona cooks a full meal for your guests in your kitchen', 130, 5);

-- Demo photos, served by the frontend from client/public/images (credits in CREDITS.md there).
UPDATE food_items SET image_url = CONCAT('/images/', LOWER(REPLACE(title, ' ', '-')), '.webp')
  WHERE title IN ('Molokhia with rice');
UPDATE food_items SET image_url = CONCAT('/images/', LOWER(REPLACE(title, ' ', '-')), '.jpg')
  WHERE title IN ('Koshari family box', 'Macarona bechamel tray', 'Kousa mahshi', 'Stuffed vine leaves',
                  'Hawawshi', 'Strawberry jam', 'Pickled red cabbage',
                  'Feteer meshaltet', 'Foul and baladi bread breakfast');
UPDATE craft_items SET image_url = CONCAT('/images/', LOWER(REPLACE(title, ' ', '-')), '.webp')
  WHERE title IN ('Knitted tote bag', 'Crochet blanket', 'Beaded bracelet', 'Crochet cake cover');
UPDATE craft_items SET image_url = CONCAT('/images/', LOWER(REPLACE(title, ' ', '-')), '.jpg')
  WHERE title IN ('Amigurumi cat', 'Beaded flower earrings');
UPDATE domestic_services SET image_url = CONCAT('/images/', LOWER(REPLACE(title, ' ', '-')), '.webp')
  WHERE title IN ('Full apartment cleaning', 'Kitchen deep clean', 'Kitchen cleaning after parties');
UPDATE domestic_services SET image_url = CONCAT('/images/', LOWER(REPLACE(title, ' ', '-')), '.jpg')
  WHERE title IN ('Ironing and folding', 'Window and balcony cleaning', 'Home cooking lesson', 'Party cooking at your home');

INSERT INTO appointment_slots (service_id, slot_date, start_time, end_time, is_booked) VALUES
  (1, '2026-11-01', '09:00', '13:00', true),
  (1, '2026-11-02', '09:00', '13:00', false),
  (1, '2026-11-04', '14:00', '18:00', false),
  (2, '2026-11-01', '14:00', '16:00', false),
  (2, '2026-11-03', '10:00', '12:00', false),
  (3, '2026-12-05', '16:00', '19:00', false),
  (1, '2026-12-14', '09:00', '13:00', false),
  (2, '2026-12-15', '10:00', '12:00', false),
  (3, '2026-12-19', '16:00', '19:00', false),
  (4, '2026-12-13', '10:00', '12:00', false),
  (4, '2026-12-16', '15:00', '17:00', false),
  (5, '2026-12-17', '09:00', '11:00', false),
  (5, '2026-12-21', '13:00', '15:00', false),
  (6, '2026-12-18', '11:00', '13:00', false),
  (6, '2026-12-22', '17:00', '19:00', false),
  (7, '2026-12-24', '12:00', '17:00', false);

-- Orders in every step. Totals = sum of lines + 20 delivery for food/craft orders.
-- Finished orders are in the past; open ones are placed relative to NOW() so the delivery board looks live.
INSERT INTO orders (customer_id, provider_id, delivery_address_id, special_instruction, status, sub_total_amount, delivery_fee, total_amount, order_date, estimated_delivery) VALUES
  (1, 1, 1, 'Extra crispy onions on the koshari please', 'completed',        380, 20, 400, '2026-10-10 12:00:00', '2026-10-10 13:30:00'),
  (2, 2, 2, NULL,                                          'in_progress',      200, 20, 220, NOW() - INTERVAL 1 DAY,      NOW() + INTERVAL 1 DAY),
  (3, 3, 3, 'There is a cat at home',                      'completed',        400, 0,  400, '2026-10-15 09:00:00', '2026-10-17 13:00:00'),
  (1, 2, 1, 'Blue and white beads please',                 'pending',          180, 20, 200, NOW() - INTERVAL 40 MINUTE,  NULL),
  (4, 1, 4, NULL,                                          'cancelled',         90, 20, 110, '2026-10-20 13:10:00', NULL),
  (2, 1, 2, 'Less salt if possible',                       'accepted',         140, 20, 160, NOW() - INTERVAL 2 HOUR,     NOW() + INTERVAL 1 HOUR),
  (4, 1, 4, 'Please call when you are downstairs',         'out_for_delivery', 110, 20, 130, NOW() - INTERVAL 3 HOUR,     NOW() - INTERVAL 10 MINUTE),
  (1, 1, 1, NULL,                                          'completed',        160, 20, 180, '2026-11-14 18:00:00', '2026-11-14 20:30:00');

INSERT INTO order_items (order_id, item_type, food_item_id, craft_item_id, service_id, slot_id, unit_price, quantity, sub_total) VALUES
  (1, 'food',    2,    NULL, NULL, NULL, 110, 2, 220),
  (1, 'food',    3,    NULL, NULL, NULL, 160, 1, 160),
  (2, 'craft',   NULL, 1,    NULL, NULL, 200, 1, 200),
  (3, 'service', NULL, NULL, 1,    1,    400, 1, 400),
  (4, 'craft',   NULL, 3,    NULL, NULL,  60, 3, 180),
  (5, 'food',    1,    NULL, NULL, NULL,  90, 1,  90),
  (6, 'food',    5,    NULL, NULL, NULL, 140, 1, 140),
  (7, 'food',    2,    NULL, NULL, NULL, 110, 1, 110),
  (8, 'food',    3,    NULL, NULL, NULL, 160, 1, 160);

-- Every step of every order (who and when). changed_by is a user_id: customers 5-8, providers 2-4.
INSERT INTO order_status_history (order_id, status, changed_by, note, changed_at) VALUES
  (1, 'pending',          5, NULL, '2026-10-10 12:00:00'),
  (1, 'accepted',         2, NULL, '2026-10-10 12:06:00'),
  (1, 'in_progress',      2, NULL, '2026-10-10 12:20:00'),
  (1, 'out_for_delivery', 2, NULL, '2026-10-10 13:15:00'),
  (1, 'completed',        2, NULL, '2026-10-10 13:42:00'),
  (2, 'pending',          6, NULL, NOW() - INTERVAL 1 DAY),
  (2, 'accepted',         3, NULL, NOW() - INTERVAL 1 DAY + INTERVAL 25 MINUTE),
  (2, 'in_progress',      3, NULL, NOW() - INTERVAL 20 HOUR),
  (3, 'pending',          7, NULL, '2026-10-15 09:00:00'),
  (3, 'accepted',         4, NULL, '2026-10-15 09:40:00'),
  (3, 'in_progress',      4, NULL, '2026-10-17 10:05:00'),
  (3, 'completed',        4, NULL, '2026-10-17 12:50:00'),
  (4, 'pending',          5, NULL, NOW() - INTERVAL 40 MINUTE),
  (5, 'pending',          8, NULL, '2026-10-20 13:10:00'),
  (5, 'cancelled',        2, 'Out of molokhia today, sorry!', '2026-10-20 13:25:00'),
  (6, 'pending',          6, NULL, NOW() - INTERVAL 2 HOUR),
  (6, 'accepted',         2, NULL, NOW() - INTERVAL 110 MINUTE),
  (7, 'pending',          8, NULL, NOW() - INTERVAL 3 HOUR),
  (7, 'accepted',         2, NULL, NOW() - INTERVAL 170 MINUTE),
  (7, 'in_progress',      2, NULL, NOW() - INTERVAL 150 MINUTE),
  (7, 'out_for_delivery', 2, NULL, NOW() - INTERVAL 40 MINUTE),
  (8, 'pending',          5, NULL, '2026-11-14 18:00:00'),
  (8, 'accepted',         2, NULL, '2026-11-14 18:03:00'),
  (8, 'in_progress',      2, NULL, '2026-11-14 18:10:00'),
  (8, 'out_for_delivery', 2, NULL, '2026-11-14 19:55:00'),
  (8, 'completed',        2, NULL, '2026-11-14 20:20:00');

-- Paid to the provider at the door: pending until the order is delivered.
INSERT INTO payment_transactions (order_id, user_id, amount, payment_method, payment_status) VALUES
  (1, 5, 400, 'cash', 'success'),
  (2, 6, 220, 'card', 'pending'),
  (3, 7, 400, 'cash', 'success'),
  (4, 5, 200, 'card', 'pending'),
  (6, 6, 160, 'cash', 'pending'),
  (7, 8, 130, 'cash', 'pending'),
  (8, 5, 180, 'card', 'success');

-- Matches service_providers.rating above (Mona 5.0, Salma 4.0).
INSERT INTO reviews (order_id, customer_id, provider_id, rating, comment) VALUES
  (1, 1, 1, 5, 'The koshari tasted just like home!'),
  (3, 3, 3, 4, 'Very clean and on time, slightly late start.');

INSERT INTO chat_conversations (customer_id, provider_id, last_message_at) VALUES
  (1, 1, '2026-10-09 20:05:00'),
  (2, 2, '2026-10-19 11:20:00'),
  (3, 3, '2026-10-14 18:00:00');

INSERT INTO chat_messages (conversation_id, sender_id, message_text, is_read, sent_at) VALUES
  (1, 5, 'Hi! Can you make the koshari less spicy?',           true,  '2026-10-09 20:00:00'),
  (1, 2, 'Yes of course, same price.',                          true,  '2026-10-09 20:05:00'),
  (2, 6, 'Is the tote bag available in green?',                 true,  '2026-10-19 11:00:00'),
  (2, 3, 'Yes, I will knit it in green for you.',               false, '2026-10-19 11:20:00'),
  (3, 7, 'Do I need to provide cleaning products?',             true,  '2026-10-14 17:50:00'),
  (3, 4, 'No, I bring everything with me.',                     true,  '2026-10-14 18:00:00');
