-- Temporary product discounts (promotions) with start/end datetime.

CREATE TABLE IF NOT EXISTS product_promotions (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  discount_type VARCHAR(10) NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value > 0),
  price_before NUMERIC(12, 2) NOT NULL CHECK (price_before >= 0),
  starts_at TIMESTAMP NOT NULL,
  ends_at TIMESTAMP NOT NULL CHECK (ends_at > starts_at),
  status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'active', 'ended', 'cancelled')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_promotions_product_id ON product_promotions(product_id);
CREATE INDEX IF NOT EXISTS idx_product_promotions_status ON product_promotions(status);
CREATE INDEX IF NOT EXISTS idx_product_promotions_ends_at ON product_promotions(ends_at);
CREATE INDEX IF NOT EXISTS idx_product_promotions_active_window
  ON product_promotions(product_id, starts_at, ends_at)
  WHERE status IN ('scheduled', 'active');
