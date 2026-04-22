-- Reviews feature: таблица отзывов + ограничения + индексы.
-- Запускать один раз в PostgreSQL.

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL CHECK (length(trim(comment)) > 0),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Один пользователь = один отзыв на товар.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'reviews_product_user_unique'
  ) THEN
    ALTER TABLE reviews
      ADD CONSTRAINT reviews_product_user_unique UNIQUE (product_id, user_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at DESC);
