-- Добавляем схему характеристик/фильтров категории.
-- Используется для:
-- - автозаполнения specifications при создании товара
-- - построения фильтров в каталоге (как в DNS)

ALTER TABLE categories
ADD COLUMN IF NOT EXISTS spec_schema jsonb;

