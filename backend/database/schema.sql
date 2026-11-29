-- =====================================================================
-- FinLit database schema  (MySQL 8.0+)
--
-- Run it with ONE of:
--   mysql -u root -p < database/schema.sql
--   npm run db:setup          (from the backend folder; also loads books + admin)
--   MySQL Workbench -> File -> Open SQL Script -> run
--
-- All timestamps are stored in UTC. DEFAULT (UTC_TIMESTAMP()) makes the
-- stored value correct no matter which time zone the MySQL server uses.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS finlit_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE finlit_db;

-- ---------------------------------------------------------------------
-- USERS  (customers and administrators; role decides access)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name                   VARCHAR(100) NOT NULL,
  email                  VARCHAR(150) NOT NULL,
  phone                  VARCHAR(25)  NULL,
  password_hash          VARCHAR(100) NOT NULL,            -- bcrypt hash, never plain text
  role                   ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  is_active              TINYINT(1)   NOT NULL DEFAULT 1,
  failed_login_attempts  INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until           DATETIME     NULL,
  last_login_at          DATETIME     NULL,
  created_at             DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role (role)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- REVOKED TOKENS  (makes logout real: a revoked JWT is refused until it expires)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti         CHAR(36)     NOT NULL,
  user_id     INT UNSIGNED NOT NULL,
  expires_at  DATETIME     NOT NULL,
  revoked_at  DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (jti),
  KEY idx_revoked_expires (expires_at),
  CONSTRAINT fk_revoked_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- BOOKS  (ids look like BOOK001 to match the frontend routes /books/BOOK001)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS books (
  id                VARCHAR(20)   NOT NULL,
  name              VARCHAR(200)  NOT NULL,
  author            VARCHAR(120)  NOT NULL,
  genre             VARCHAR(60)   NOT NULL,
  price             DECIMAL(10,2) NOT NULL,
  stock             INT UNSIGNED  NOT NULL DEFAULT 0,
  pages             INT UNSIGNED  NULL,
  language          VARCHAR(40)   NOT NULL DEFAULT 'English',
  publication_year  SMALLINT UNSIGNED NULL,
  description       TEXT          NULL,
  image             MEDIUMTEXT    NULL,                    -- image URL or small data: URL
  created_at        DATETIME      NOT NULL DEFAULT (UTC_TIMESTAMP()),
  updated_at        DATETIME      NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id),
  KEY idx_books_genre (genre),
  KEY idx_books_name (name),
  CONSTRAINT chk_books_price CHECK (price >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- CART  (one row per user + book; prices are never stored here)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cart_items (
  user_id     INT UNSIGNED NOT NULL,
  book_id     VARCHAR(20)  NOT NULL,
  quantity    INT UNSIGNED NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (user_id, book_id),
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_book FOREIGN KEY (book_id) REFERENCES books (id) ON DELETE CASCADE,
  CONSTRAINT chk_cart_qty CHECK (quantity >= 1)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- ORDERS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id               INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  order_id         VARCHAR(30)   NOT NULL,                 -- public id, e.g. FL-20261122-K4P9X
  user_id          INT UNSIGNED  NOT NULL,
  customer_name    VARCHAR(100)  NOT NULL,                 -- snapshot at purchase time
  customer_email   VARCHAR(150)  NOT NULL,
  delivery_name    VARCHAR(100)  NOT NULL,
  delivery_phone   VARCHAR(25)   NOT NULL,
  delivery_address VARCHAR(255)  NOT NULL,
  delivery_city    VARCHAR(80)   NOT NULL,
  delivery_notes   VARCHAR(500)  NULL,
  subtotal         DECIMAL(10,2) NOT NULL,
  delivery_charge  DECIMAL(10,2) NOT NULL,
  total            DECIMAL(10,2) NOT NULL,
  order_status     ENUM('Processing','Shipped','Out for Delivery','Delivered','Cancelled')
                   NOT NULL DEFAULT 'Processing',
  created_at       DATETIME      NOT NULL DEFAULT (UTC_TIMESTAMP()),
  updated_at       DATETIME      NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_order_id (order_id),
  KEY idx_orders_user (user_id, created_at),
  KEY idx_orders_status (order_status),
  KEY idx_orders_created (created_at),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB;

-- Purchased books. name/author/price are copied so history stays correct
-- even if the book is later edited or deleted.
CREATE TABLE IF NOT EXISTS order_items (
  id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  order_id    INT UNSIGNED  NOT NULL,
  book_id     VARCHAR(20)   NULL,
  book_name   VARCHAR(200)  NOT NULL,
  author      VARCHAR(120)  NOT NULL,
  genre       VARCHAR(60)   NOT NULL,
  price       DECIMAL(10,2) NOT NULL,
  quantity    INT UNSIGNED  NOT NULL,
  line_total  DECIMAL(10,2) NOT NULL,
  PRIMARY KEY (id),
  KEY idx_items_order (order_id),
  KEY idx_items_book (book_id),
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_items_book  FOREIGN KEY (book_id)  REFERENCES books (id)  ON DELETE SET NULL,
  CONSTRAINT chk_items_qty CHECK (quantity >= 1)
) ENGINE=InnoDB;

-- Delivery tracking timeline (one row each time the status changes)
CREATE TABLE IF NOT EXISTS order_status_history (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id    INT UNSIGNED NOT NULL,
  status      VARCHAR(30)  NOT NULL,
  note        VARCHAR(255) NULL,
  changed_by  INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id),
  KEY idx_history_order (order_id, created_at),
  CONSTRAINT fk_history_order FOREIGN KEY (order_id)   REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_history_user  FOREIGN KEY (changed_by) REFERENCES users (id)  ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- PAYMENTS  (QR payment records; 'Paid' is only ever set by an administrator)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id              INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  reference       VARCHAR(40)   NOT NULL,                  -- unique payment reference shown to the customer
  order_id        INT UNSIGNED  NOT NULL,
  user_id         INT UNSIGNED  NOT NULL,
  amount          DECIMAL(10,2) NOT NULL,                  -- amount due, copied from the order total
  method          VARCHAR(30)   NOT NULL DEFAULT 'QR Payment',
  status          ENUM('Pending','Paid','Failed') NOT NULL DEFAULT 'Pending',
  transaction_id  VARCHAR(100)  NULL,                      -- bank / wallet transaction id
  payer_note      VARCHAR(255)  NULL,
  submitted_at    DATETIME      NULL,                      -- when the customer reported paying
  amount_received DECIMAL(10,2) NULL,                      -- amount the admin confirmed receiving
  verified_by     INT UNSIGNED  NULL,
  verified_at     DATETIME      NULL,
  admin_note      VARCHAR(255)  NULL,
  created_at      DATETIME      NOT NULL DEFAULT (UTC_TIMESTAMP()),
  updated_at      DATETIME      NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_reference (reference),
  UNIQUE KEY uq_payments_order (order_id),
  UNIQUE KEY uq_payments_txn (transaction_id),             -- one transaction cannot pay two orders
  KEY idx_payments_status (status),
  KEY idx_payments_user (user_id),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id)    REFERENCES orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_payments_user  FOREIGN KEY (user_id)     REFERENCES users (id),
  CONSTRAINT fk_payments_admin FOREIGN KEY (verified_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- RECEIPTS  (issued only when a payment has been verified)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS receipts (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  receipt_number  VARCHAR(40)  NOT NULL,
  order_id        INT UNSIGNED NOT NULL,
  payment_id      INT UNSIGNED NOT NULL,
  issued_at       DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id),
  UNIQUE KEY uq_receipts_number (receipt_number),
  UNIQUE KEY uq_receipts_order (order_id),
  UNIQUE KEY uq_receipts_payment (payment_id),
  CONSTRAINT fk_receipts_order   FOREIGN KEY (order_id)   REFERENCES orders (id)   ON DELETE CASCADE,
  CONSTRAINT fk_receipts_payment FOREIGN KEY (payment_id) REFERENCES payments (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- GRIEVANCES
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS grievances (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  grievance_id    VARCHAR(30)  NOT NULL,                   -- public id, e.g. GRV-20261122-7QH2M
  user_id         INT UNSIGNED NOT NULL,
  order_id        INT UNSIGNED NULL,                       -- optional related order
  category        VARCHAR(40)  NOT NULL,
  subject         VARCHAR(150) NOT NULL,
  message         TEXT         NOT NULL,
  status          ENUM('Pending','In Progress','Resolved') NOT NULL DEFAULT 'Pending',
  admin_response  TEXT         NULL,
  responded_by    INT UNSIGNED NULL,
  responded_at    DATETIME     NULL,
  created_at      DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  updated_at      DATETIME     NOT NULL DEFAULT (UTC_TIMESTAMP()),
  PRIMARY KEY (id),
  UNIQUE KEY uq_grievances_gid (grievance_id),
  KEY idx_grievances_user (user_id, created_at),
  KEY idx_grievances_status (status),
  CONSTRAINT fk_griev_user  FOREIGN KEY (user_id)      REFERENCES users (id),
  CONSTRAINT fk_griev_order FOREIGN KEY (order_id)     REFERENCES orders (id) ON DELETE SET NULL,
  CONSTRAINT fk_griev_admin FOREIGN KEY (responded_by) REFERENCES users (id)  ON DELETE SET NULL
) ENGINE=InnoDB;
