-- Extended review structure: usage period, pros, cons.

ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS usage_period TEXT,
  ADD COLUMN IF NOT EXISTS pros TEXT,
  ADD COLUMN IF NOT EXISTS cons TEXT;
