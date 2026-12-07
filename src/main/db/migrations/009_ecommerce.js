'use strict';
// Phase 6: e-commerce storefront catalog flags, online orders, prescription attachments, and FEFO batch reservations.

module.exports = {
  version: 9,
  name: 'ecommerce',
  up(db) {
    db.exec(`
      ALTER TABLE products ADD COLUMN online_enabled INTEGER NOT NULL DEFAULT 1 CHECK (online_enabled IN (0, 1));
      ALTER TABLE products ADD COLUMN online_featured INTEGER NOT NULL DEFAULT 0 CHECK (online_featured IN (0, 1));
      ALTER TABLE products ADD COLUMN online_description TEXT;
      ALTER TABLE products ADD COLUMN online_usage TEXT;
      ALTER TABLE products ADD COLUMN online_precautions TEXT;

      CREATE TABLE online_orders (
        id TEXT PRIMARY KEY,
        branch_id TEXT NOT NULL REFERENCES branches (id),
        order_no TEXT NOT NULL UNIQUE COLLATE NOCASE,
        external_id TEXT UNIQUE,
        source TEXT NOT NULL DEFAULT 'website' CHECK (source IN ('website', 'whatsapp', 'phone')),
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'under_review', 'packed', 'dispatched', 'delivered', 'cancelled')),
        customer_id TEXT REFERENCES customers (id),
        customer_name TEXT NOT NULL CHECK (length(customer_name) BETWEEN 1 AND 120),
        customer_phone TEXT NOT NULL CHECK (length(customer_phone) BETWEEN 6 AND 32),
        whatsapp_phone TEXT,
        delivery_address TEXT NOT NULL CHECK (length(delivery_address) BETWEEN 3 AND 400),
        delivery_city TEXT,
        delivery_area TEXT,
        delivery_slot TEXT,
        delivery_notes TEXT,
        pharmacist_notes TEXT,
        payment_method TEXT NOT NULL DEFAULT 'cod' CHECK (payment_method IN ('cod', 'online', 'easypaisa', 'jazzcash', 'card', 'bank')),
        payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending_verification', 'paid', 'refunded')),
        payment_ref TEXT,
        rx_required INTEGER NOT NULL DEFAULT 0 CHECK (rx_required IN (0, 1)),
        rx_image_data TEXT,
        rx_mime TEXT,
        rx_filename TEXT,
        rx_verified_by TEXT REFERENCES users (id),
        rx_verified_at TEXT,
        subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
        discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
        delivery_fee INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
        total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
        rider_name TEXT,
        rider_phone TEXT,
        tracking_ref TEXT,
        packed_by TEXT REFERENCES users (id),
        packed_at TEXT,
        dispatched_by TEXT REFERENCES users (id),
        dispatched_at TEXT,
        delivered_at TEXT,
        cancelled_by TEXT REFERENCES users (id),
        cancelled_at TEXT,
        cancel_reason TEXT,
        sale_id TEXT REFERENCES sales (id),
        placed_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX online_orders_branch_status ON online_orders (branch_id, status, placed_at DESC);
      CREATE INDEX online_orders_phone ON online_orders (customer_phone);

      CREATE TABLE online_order_lines (
        id TEXT PRIMARY KEY,
        branch_id TEXT NOT NULL REFERENCES branches (id),
        order_id TEXT NOT NULL REFERENCES online_orders (id),
        line_no INTEGER NOT NULL CHECK (line_no >= 1),
        product_id TEXT NOT NULL REFERENCES products (id),
        unit_id TEXT NOT NULL REFERENCES product_units (id),
        product_name TEXT NOT NULL,
        unit_name TEXT NOT NULL,
        unit_factor INTEGER NOT NULL DEFAULT 1 CHECK (unit_factor >= 1),
        qty_units INTEGER NOT NULL CHECK (qty_units >= 1),
        qty_base INTEGER NOT NULL CHECK (qty_base >= 1),
        unit_price INTEGER NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
        discount_amount INTEGER NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
        net_amount INTEGER NOT NULL DEFAULT 0 CHECK (net_amount >= 0),
        rx_required INTEGER NOT NULL DEFAULT 0 CHECK (rx_required IN (0, 1)),
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX online_order_lines_order ON online_order_lines (order_id, active);

      CREATE TABLE stock_reservations (
        id TEXT PRIMARY KEY,
        branch_id TEXT NOT NULL REFERENCES branches (id),
        order_id TEXT NOT NULL REFERENCES online_orders (id),
        order_line_id TEXT NOT NULL REFERENCES online_order_lines (id),
        product_id TEXT NOT NULL REFERENCES products (id),
        batch_id TEXT NOT NULL REFERENCES batches (id),
        qty INTEGER NOT NULL CHECK (qty >= 1),
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'consumed', 'released')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX stock_reservations_branch_product ON stock_reservations (branch_id, product_id, status);
      CREATE INDEX stock_reservations_order ON stock_reservations (order_id, status);
    `);
  },
};
