# Herfa — Setup and User Guide

How to install the Women Empowerment Platform on a Windows laptop with XAMPP, run it, and use it as a
customer, a provider and an admin.

---

## 1. What you need (install once)

| Program | Why | Where |
|---|---|---|
| **XAMPP** | The MySQL database (and phpMyAdmin to load it) | https://www.apachefriends.org |
| **Node.js — LTS version** | Runs the backend and the website | https://nodejs.org |
| **Git** (optional, recommended) | Download the code and get updates with one command | https://git-scm.com |

When installing Node.js keep the defaults (leave **"Add to PATH"** ticked).
Then **close every PowerShell window and open a new one**, and check:

```
node -v
npm -v
```

Both should print a version number. If `npm` is "not recognized", restart the laptop.

---

## 2. Download the code

**With Git (recommended — updating later is one command):**

```
cd D:\
git clone https://github.com/yourcoderomar/women-empowerment.git
cd women-empowerment
```

**Without Git:** open https://github.com/yourcoderomar/women-empowerment → green **Code** button → **Download ZIP**
→ extract it (for example to `D:\women-empowerment`). A ZIP does not update itself: download it again to get changes.

---

## 3. Create the database

1. Open the **XAMPP Control Panel** and click **Start** next to **Apache** and **MySQL** (both turn green).
2. Open http://localhost/phpmyadmin
3. Click the **Import** tab → **Choose file** → pick `database/women_platform.sql` from the project folder → **Import**.

This creates the database **`women_platform`** with all tables, demo accounts, demo products and their photos.
You do not need to create the database first.

> Importing again deletes everything in `women_platform` and loads the demo data fresh. Use it to reset.

---

## 4. Settings file (`.env`)

In the project folder, copy `.env.example` to a new file named `.env` (in PowerShell: `copy .env.example .env`).
The defaults work with a fresh XAMPP:

```
PORT=3000
DATABASE_URL=mysql://root:@localhost:3306/women_platform
JWT_SECRET=change-me-to-a-long-random-string
ADMIN_SECRET=dev-admin-secret
COMMISSION_RATE=0.10
```

If your MySQL `root` user has a password, put it after `root:` → `mysql://root:YOURPASSWORD@localhost:3306/women_platform`.

---

## 5. Install and start

You need **two PowerShell windows**, both left open while you use the app.

**Window 1 — backend** (in the project folder):

```
npm install
npm run dev
```

Wait for `API running on http://localhost:3000`.

**Window 2 — website** (in the `client` folder):

```
cd client
npm install
npm run dev
```

Wait for `Local: http://localhost:5173/`.

`npm install` is only needed the first time and after updates. Next time just run `npm run dev` in each window.

**Open http://localhost:5173 in Chrome or Edge.**

---

## 6. Demo accounts

All passwords: **`password123`**

| Email | Role | Notes |
|---|---|---|
| `sara@example.com` | Customer | Also `omar@`, `laila@`, `karim@example.com` |
| `mona@example.com` | Provider — Mona's Kitchen | Verified, sells home-cooked meals and cooking services (lessons, party cooking) |
| `hoda@example.com` | Provider — Hoda Handmade | Verified, sells handmade crochet, knitting and beadwork, plus homemade jams and pickles |
| `salma@example.com` | Provider — Salma Home Services | Verified, sells cleaning and ironing services, plus feteer and breakfast breads |
| `nour@example.com` | Provider — Nour Sweets | **Pending**: no products yet. She adds her own (food only) after an admin accepts her |
| `admin@example.com` | Admin | Dashboard: orders, deliveries, sales and profit, providers (accept, suspend, delete) and customers |

Every product belongs to one store only, so no two stores offer the same product. Product photos are stored in
`client/public/images` (credits for the downloaded ones in `client/public/images/CREDITS.md`).

---

## 7. How to use the app

### Customer (e.g. sara)

1. **Browse** — switch between *Homemade food*, *Handmade crafts* and *Home services*, or search.
   - "Only 2 left" = low stock. "Out of stock" items can't be added.
2. **Add to cart** (or **Book** for a service). One order comes from **one store**; adding from another store asks
   whether to empty the cart first.
3. **Cart** (top right) → checkout:
   1. Change quantities with − / + (it stops at the stock available).
   2. For a service, **choose an appointment time**.
   3. Choose a saved **address** or add a new one.
   4. **Payment**: cash or card, paid to the provider **when the order arrives** (or at the appointment for a
      service). Nothing is charged online.
   5. Optional note for the store (e.g. a message on the cake).
   6. **Place order**. Food and crafts add a 20 EGP delivery fee; services have none.
4. You land on the **order page**. It updates by itself every few seconds:
   - a line at the top says what is happening now and when to expect it (it turns red if the provider is late);
   - the steps with the time each one happened: **Placed → Accepted → Preparing → Out for delivery → Delivered**
     (a service: Placed → Accepted → In progress → Done);
   - **Messages** — chat with the provider about the order;
   - **Activity** — every step, who made it and when (and why, if it was cancelled);
   - the provider's phone number once she accepts.
   You can **Cancel** until the provider accepts.
5. After delivery, **rate the order** (1 to 5 stars and a comment) on the same page. The shop's rating is the average.
6. **Orders** lists all your orders with their step and expected time; click one to open it.

You can fill a cart without logging in — you'll be asked to log in at checkout and brought back to the cart.

### Provider (e.g. mona)

- **Orders** — incoming orders. **You deliver food and craft orders yourself.** Open an order and move it along:
  1. Set the **expected delivery time** (the customer sees it) and **Accept order** — or **Cancel order** with a reason.
  2. **Start preparing**.
  3. **Out for delivery** when you leave with it.
  4. **Mark delivered** when it is handed over and paid. This also records the payment as paid (cash or card at
     the door).
  A service skips step 3: **Start the service**, then **Mark done**. You can change the expected time while the
  order is open (**Save time**). The page also shows the address, the customer's phone and the chat with her.
  From the list you can take the next step without opening the order.
- **My shop** — everything you sell, grouped by type:
  - **Add listing** — title, description, category, photo (JPEG/PNG/WebP, **under 2 MB**), price, and stock
    (leave stock empty for "made to order"). For services: hourly rate and hours needed.
  - **Edit** — change any field or replace the photo.
  - **Restock** — appears on out-of-stock items; set a new stock number.
  - **Hide / Show** (food) — take an item off the market without deleting it.
  - **Delete** — asks "Delete for good?" on the same row; click **Delete** again to confirm or **Keep** to cancel.
    Prefer **Hide** for items that have past orders (deleting removes the item name from those orders).
  - **Time slots** (services) — add the dates and times customers can book. **Customers can't book a service
    that has no free time**, so keep adding times. Booked times can't be changed; free ones can be removed.
- **Documents** — upload your verification documents (ID card, criminal record, birth certificate) as photos or
  scans. A **new provider must do this first**: an admin checks them and accepts the shop before she can sell.

### Admin (admin@example.com)

The admin only uses the **dashboard**: logging in opens it, and Home, Browse and Orders are not shown. The menu on the
left has six sections. The **date range** at the top right (all time, last 7 / 30 / 90 days, this year) changes the
numbers in every section.

- **Overview** — total sales, **your profit** (commission), what providers earned, and the value of orders still
  open; then orders, customers, providers and how many are waiting for approval. Below: sales per day split into
  provider earnings and your commission (hover a bar), orders by status, top providers, providers waiting for
  approval, and the latest orders.
- **Orders** — every order with provider, customer, status, payment, total and your commission on it. Filter by
  status or provider, or search by order number, provider or customer.
- **Deliveries** — the delivery process for the whole platform:
  - **Live board** — every order not finished yet, in its step (waiting to accept, accepted, preparing, out for
    delivery), with how long it has been in that step and the time the provider gave. Late ones are marked red and
    counted on the menu.
  - **Where the time goes** — the average time of each stage (accepting, starting, preparing, on the road) and from
    order to door; **On time** — how many deliveries arrived before the time the provider gave.
  - **By provider** — open and late orders, deliveries, average time and on-time share for each provider.
  - **Latest deliveries** — when each was placed and delivered, how long it took and how late or early it was.
  - Click any order (here or in **Orders**) to see its **full process**: every step with who made it, the time and
    how long it took since the step before, the promised and actual delivery time, address, phones, payment,
    items and the customer's rating.
- **Providers** — all providers with their status (Waiting, Active, Suspended, Rejected), items, orders, sales, what
  they earned and what you earned from them. Click one to open her **profile**:
  - her contact details, national ID number and verification documents;
  - every item in her shop with price, stock and how many were sold, and all her orders;
  - **Accept** or **Reject** (waiting providers; accepting someone with no documents asks you to confirm),
    **Suspend** (an active shop disappears from the market and can't take new orders or add items; she can still
    finish open orders), **Reactivate**, and **Delete** (removes her account, items and orders for good; it asks
    first).
- **Customers** — all customers with phone, city, number of orders, how much they spent and their last order. Click
  one to see her or his orders.
- **Finance** — total sales, your profit, provider earnings and what is still to come; how the money splits between
  providers and you; payments (paid, unpaid, failed); money lost to cancellations; sales per day; and a table per
  provider with sales, delivery fees, what she earns and your commission.

**How the profit is worked out:** you keep a commission of **10 %** of each **completed** order's price (the
delivery fee is not included and goes to the provider). The provider earns the rest. Change the rate with
`COMMISSION_RATE` in `.env` (e.g. `COMMISSION_RATE=0.15` for 15 %) and restart the backend. The rate applies to all
orders, past ones included.

After you accept or reactivate a provider, her **My shop** unlocks the next time she opens a page.

**Try the whole flow:** log in as `nour@` → Documents → upload a photo → log out → log in as `admin@` → Providers →
Waiting → Nour Sweets → check her documents → Accept → log in as `nour@` → My shop → Add listing.

---

## 8. Getting updates

**With Git:** in the project folder

```
git pull
npm install
cd client
npm install
```

Then restart both windows (`Ctrl + C`, then `npm run dev` again) and press **Ctrl + Shift + R** in the browser.

If the update changed the demo data (`database/women_platform.sql`), import it again in phpMyAdmin (step 3), or
run `npm run seed`. This resets all data. You don't need to do this for the database to work: when the backend
starts it adds anything new (like the delivery steps) to your existing database and keeps your data.
The demo orders that are still open are dated relative to when you load the demo data, so the delivery board
looks live; `npm run seed` uses your computer's time zone, phpMyAdmin uses the database server's.

**With a ZIP:** download it again, copy your `.env` into the new folder, and repeat steps 5 (and 3 if needed).

---

## 9. Problems and fixes

| You see | Why | Fix |
|---|---|---|
| `npm : The term 'npm' is not recognized` | Node.js isn't installed or PowerShell was open before installing | Install Node.js LTS, close all PowerShell windows, open a new one (or restart) |
| `ECONNREFUSED ... :3306` in the backend window | MySQL isn't running | XAMPP Control Panel → **Start** MySQL. If it won't start, click **Logs** |
| `Unknown database 'women_platform'` | Database not imported | Do step 3 |
| "Wrong email or password" with demo accounts | Demo data not loaded | Import `database/women_platform.sql` again |
| Page shows "Request failed (500)" | Backend not running or can't reach MySQL | Check window 1 for the error |
| Old version of the site (e.g. no **Cart** link) | An old `npm run dev` is still running | Close all windows, run `taskkill /F /IM node.exe`, start both again, open the address Vite prints, **Ctrl + Shift + R** |
| Port already in use / site on `:5174` | Another copy is running | Same as above |
| Products show a coloured letter instead of a photo | Old database, or the item has no photo | Re-import the SQL file (step 3); new items need a photo added in **My shop** |
| `request entity too large` when adding a product | Photo is bigger than 2 MB | Use a smaller photo (resize it, or take a screenshot of it) |
| Changed settings in `.env` but nothing changed | Backend reads `.env` at start | Restart window 1 |

**Stop everything:** close both PowerShell windows (or press `Ctrl + C` in each). To stop all Node processes at
once: `taskkill /F /IM node.exe`.

---

## 10. Open it from another device (optional)

With the app running on this laptop, a phone or laptop on the **same Wi-Fi** can use it too:

1. Run `ipconfig` and note the **IPv4 Address** (e.g. `192.168.1.20`).
2. When Windows asks, **Allow** Node.js on private networks.
3. On the other device open `http://192.168.1.20:5173`.
