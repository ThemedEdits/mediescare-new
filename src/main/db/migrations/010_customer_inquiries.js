'use strict';
// Customer Inquiries: synced storefront contact form submissions & manual pharmacy care desk inquiries.

module.exports = {
  version: 10,
  name: 'customer_inquiries',
  up(db) {
    db.exec(`
      CREATE TABLE customer_inquiries (
        id TEXT PRIMARY KEY,
        branch_id TEXT NOT NULL REFERENCES branches (id),
        inquiry_no TEXT NOT NULL UNIQUE COLLATE NOCASE,
        external_id TEXT UNIQUE,
        source TEXT NOT NULL DEFAULT 'website' CHECK (source IN ('website', 'whatsapp', 'phone', 'walkin')),
        status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved', 'archived')),
        first_name TEXT NOT NULL CHECK (length(first_name) BETWEEN 1 AND 80),
        last_name TEXT NOT NULL CHECK (length(last_name) BETWEEN 1 AND 80),
        customer_name TEXT NOT NULL CHECK (length(customer_name) BETWEEN 1 AND 160),
        email TEXT,
        phone TEXT NOT NULL CHECK (length(phone) BETWEEN 6 AND 32),
        message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 2000),
        staff_notes TEXT,
        response_text TEXT,
        replied_via TEXT CHECK (replied_via IS NULL OR replied_via IN ('whatsapp', 'email', 'phone', 'desk', 'note')),
        replied_by TEXT REFERENCES users (id),
        replied_at TEXT,
        resolved_by TEXT REFERENCES users (id),
        resolved_at TEXT,
        customer_id TEXT REFERENCES customers (id),
        submitted_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX customer_inquiries_branch_status ON customer_inquiries (branch_id, status, submitted_at DESC);
      CREATE INDEX customer_inquiries_phone ON customer_inquiries (phone);
    `);
  },
};
