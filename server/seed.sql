-- Очищаем существующие данные (если есть)
TRUNCATE TABLE order_items, orders, cart_items, carts, reviews, wishlist, product_images, products, brands, categories, users RESTART IDENTITY CASCADE;

-- Добавляем категории
INSERT INTO categories (name, slug, description, image_url) VALUES
('Смартфоны', 'smartphones', 'Мобильные телефоны и смартфоны ведущих брендов', '/images/categories/smartphones.jpg'),
('Ноутбуки', 'laptops', 'Портативные компьютеры для работы и учебы', '/images/categories/laptops.jpg'),
('Планшеты', 'tablets', 'Планшеты для развлечений и творчества', '/images/categories/tablets.jpg'),
('Наушники', 'headphones', 'Беспроводные и проводные наушники', '/images/categories/headphones.jpg'),
('Умные часы', 'smartwatches', 'Умные часы и фитнес-браслеты', '/images/categories/smartwatches.jpg'),
('Аксессуары', 'accessories', 'Чехлы, защитные стекла, зарядки', '/images/categories/accessories.jpg'),
('Игровые приставки', 'gaming-consoles', 'Игровые консоли и аксессуары', '/images/categories/consoles.jpg'),
('Фототехника', 'cameras', 'Фотоаппараты и видеокамеры', '/images/categories/cameras.jpg');

-- Добавляем бренды
INSERT INTO brands (name, country, logo_url) VALUES
('Apple', 'США', '/images/brands/apple.png'),
('Samsung', 'Южная Корея', '/images/brands/samsung.png'),
('Xiaomi', 'Китай', '/images/brands/xiaomi.png'),
('Sony', 'Япония', '/images/brands/sony.png'),
('LG', 'Южная Корея', '/images/brands/lg.png'),
('Huawei', 'Китай', '/images/brands/huawei.png'),
('Honor', 'Китай', '/images/brands/honor.png'),
('Google', 'США', '/images/brands/google.png'),
('OnePlus', 'Китай', '/images/brands/oneplus.png'),
('Dell', 'США', '/images/brands/dell.png'),
('HP', 'США', '/images/brands/hp.png'),
('Lenovo', 'Китай', '/images/brands/lenovo.png'),
('Asus', 'Тайвань', '/images/brands/asus.png'),
('Acer', 'Тайвань', '/images/brands/acer.png'),
('Microsoft', 'США', '/images/brands/microsoft.png');

-- Добавляем товары
INSERT INTO products (name, slug, description, price, old_price, quantity, category_id, brand_id, rating, review_count, is_active, is_featured, specifications) VALUES
-- Смартфоны Apple
('Apple iPhone 15 Pro Max 256GB', 'iphone-15-pro-max-256', 'Флагманский смартфон Apple с титановым корпусом, камерой 48MP и чипом A17 Pro', 129990, 139990, 15, 1, 1, 4.9, 234, true, true, 
 '{"color": ["Натуральный титан", "Синий титан", "Белый титан"], "memory": "256GB", "ram": "8GB", "screen": "6.7", "camera": "48MP", "battery": "4422mAh"}'::jsonb),

('Apple iPhone 15 Pro 128GB', 'iphone-15-pro-128', 'iPhone 15 Pro с титановым корпусом и чипом A17 Pro', 99990, 109990, 23, 1, 1, 4.8, 156, true, true,
 '{"color": ["Натуральный титан", "Синий титан", "Черный титан"], "memory": "128GB", "ram": "8GB", "screen": "6.1", "camera": "48MP", "battery": "3274mAh"}'::jsonb),

('Apple iPhone 15 128GB', 'iphone-15-128', 'iPhone 15 с динамическим островом и камерой 48MP', 79990, 84990, 42, 1, 1, 4.7, 189, true, false,
 '{"color": ["Розовый", "Желтый", "Зеленый", "Синий", "Черный"], "memory": "128GB", "ram": "6GB", "screen": "6.1", "camera": "48MP", "battery": "3349mAh"}'::jsonb),

-- Смартфоны Samsung
('Samsung Galaxy S24 Ultra 512GB', 'samsung-s24-ultra-512', 'Флагман Samsung с AI функциями, стилусом S Pen и камерой 200MP', 119990, 129990, 12, 1, 2, 4.8, 178, true, true,
 '{"color": ["Титан черный", "Титан серый", "Титан фиолетовый"], "memory": "512GB", "ram": "12GB", "screen": "6.8", "camera": "200MP", "battery": "5000mAh"}'::jsonb),

('Samsung Galaxy S24+ 256GB', 'samsung-s24-plus-256', 'Samsung Galaxy S24+ с большим экраном и AI функциями', 89990, 99990, 18, 1, 2, 4.7, 123, true, true,
 '{"color": ["Черный", "Серый", "Фиолетовый"], "memory": "256GB", "ram": "12GB", "screen": "6.7", "camera": "50MP", "battery": "4900mAh"}'::jsonb),

('Samsung Galaxy A55 256GB', 'samsung-a55-256', 'Средний класс Samsung с отличным соотношением цены и качества', 39990, 44990, 34, 1, 2, 4.5, 67, true, false,
 '{"color": ["Черный", "Синий", "Фиолетовый"], "memory": "256GB", "ram": "8GB", "screen": "6.5", "camera": "50MP", "battery": "5000mAh"}'::jsonb),

-- Xiaomi
('Xiaomi 14 Ultra 512GB', 'xiaomi-14-ultra-512', 'Флагман Xiaomi с камерой Leica и чипом Snapdragon 8 Gen 3', 89990, 99990, 9, 1, 3, 4.7, 89, true, true,
 '{"color": ["Черный", "Белый"], "memory": "512GB", "ram": "16GB", "screen": "6.73", "camera": "50MP Leica", "battery": "5300mAh"}'::jsonb),

('Xiaomi 14 256GB', 'xiaomi-14-256', 'Компактный флагман Xiaomi с камерой Leica', 69990, 74990, 14, 1, 3, 4.6, 56, true, false,
 '{"color": ["Черный", "Белый", "Зеленый"], "memory": "256GB", "ram": "12GB", "screen": "6.36", "camera": "50MP Leica", "battery": "4610mAh"}'::jsonb),

('Xiaomi Redmi Note 13 Pro+ 256GB', 'redmi-note-13-pro-plus-256', 'Стильный смартфон с изогнутым экраном и быстрой зарядкой', 34990, 39990, 45, 1, 3, 4.6, 234, true, false,
 '{"color": ["Черный", "Фиолетовый", "Белый"], "memory": "256GB", "ram": "8GB", "screen": "6.67", "camera": "200MP", "battery": "5000mAh"}'::jsonb),

-- Ноутбуки Apple
('MacBook Pro 16" M3 Max 1TB', 'macbook-pro-16-m3-max-1tb', 'Мощный ноутбук для профессионалов с чипом M3 Max', 349990, 379990, 5, 2, 1, 4.9, 45, true, true,
 '{"chip": "M3 Max", "memory": "48GB", "ssd": "1TB", "screen": "16.2", "color": ["Серебристый", "Космический серый"]}'::jsonb),

('MacBook Pro 14" M3 Pro 512GB', 'macbook-pro-14-m3-pro-512', 'Профессиональный ноутбук для работы и творчества', 219990, 239990, 8, 2, 1, 4.8, 67, true, true,
 '{"chip": "M3 Pro", "memory": "18GB", "ssd": "512GB", "screen": "14.2", "color": ["Серебристый", "Космический серый"]}'::jsonb),

('MacBook Air 13" M2 256GB', 'macbook-air-13-m2-256', 'Тонкий и легкий ноутбук для повседневных задач', 119990, 129990, 23, 2, 1, 4.8, 189, true, true,
 '{"chip": "M2", "memory": "8GB", "ssd": "256GB", "screen": "13.6", "color": ["Полуночный", "Звездный свет", "Серебристый"]}'::jsonb),

-- Ноутбуки Windows
('ASUS ROG Zephyrus G16 2024', 'asus-rog-zephyrus-g16-2024', 'Игровой ноутбук с RTX 4080 и Intel Core i9', 249990, 269990, 6, 2, 13, 4.8, 34, true, true,
 '{"processor": "Intel Core i9-14900H", "graphics": "RTX 4080 12GB", "ram": "32GB", "ssd": "1TB", "screen": "16 QHD 240Hz", "color": ["Серый"]}'::jsonb),

('Dell XPS 15 9530', 'dell-xps-15-9530', 'Премиальный ультрабук для работы и творчества', 189990, 199990, 7, 2, 10, 4.7, 23, true, false,
 '{"processor": "Intel Core i7-13700H", "graphics": "RTX 4050", "ram": "32GB", "ssd": "1TB", "screen": "15.6 OLED", "color": ["Платиновый"]}'::jsonb),

('Lenovo ThinkPad X1 Carbon Gen 11', 'lenovo-thinkpad-x1-carbon-gen-11', 'Бизнес-ноутбук премиум-класса', 159990, 169990, 4, 2, 12, 4.8, 56, true, false,
 '{"processor": "Intel Core i7-1365U", "ram": "16GB", "ssd": "512GB", "screen": "14 WUXGA", "color": ["Черный"]}'::jsonb),

-- Планшеты
('iPad Pro 13" M4 1TB', 'ipad-pro-13-m4-1tb', 'Профессиональный планшет с чипом M4 и OLED экраном', 179990, 189990, 8, 3, 1, 4.9, 34, true, true,
 '{"chip": "M4", "memory": "16GB", "storage": "1TB", "screen": "13 OLED", "color": ["Серебристый", "Космический серый"]}'::jsonb),

('iPad Air 11" M2 256GB', 'ipad-air-11-m2-256', 'Мощный планшет для творчества и учебы', 75990, 79990, 15, 3, 1, 4.7, 67, true, true,
 '{"chip": "M2", "memory": "8GB", "storage": "256GB", "screen": "11 Liquid Retina", "color": ["Синий", "Фиолетовый", "Звездный свет"]}'::jsonb),

('Samsung Galaxy Tab S9 Ultra', 'samsung-tab-s9-ultra', 'Флагманский планшет с большим экраном и S Pen', 109990, 119990, 6, 3, 2, 4.7, 45, true, false,
 '{"processor": "Snapdragon 8 Gen 2", "ram": "12GB", "storage": "256GB", "screen": "14.6 AMOLED", "color": ["Графитовый", "Бежевый"]}'::jsonb),

-- Наушники
('Sony WH-1000XM5', 'sony-wh-1000xm5', 'Лучшие беспроводные наушники с шумоподавлением', 34990, 39990, 32, 4, 4, 4.9, 567, true, true,
 '{"type": "Полноразмерные", "connection": "Bluetooth 5.2", "noise_cancelling": true, "battery": "30 часов", "color": ["Черный", "Серебристый"]}'::jsonb),

('Apple AirPods Pro 2', 'airpods-pro-2', 'Беспроводные наушники с активным шумоподавлением', 24990, 27990, 45, 4, 1, 4.8, 890, true, true,
 '{"type": "Внутриканальные", "chip": "H2", "noise_cancelling": true, "battery": "30 часов с кейсом", "color": ["Белый"]}'::jsonb),

('Samsung Galaxy Buds2 Pro', 'samsung-buds2-pro', 'Компактные наушники с 24-бит звуком', 15990, 18990, 28, 4, 2, 4.6, 234, true, false,
 '{"type": "Внутриканальные", "noise_cancelling": true, "battery": "18 часов", "color": ["Фиолетовый", "Черный", "Белый"]}'::jsonb),

-- Умные часы
('Apple Watch Series 9', 'apple-watch-series-9', 'Умные часы с новым чипом S9 и жестом двойного касания', 45990, 49990, 25, 5, 1, 4.8, 456, true, true,
 '{"size": ["41mm", "45mm"], "gps": true, "water_resistant": true, "battery": "18 часов", "color": ["Midnight", "Starlight", "Silver"]}'::jsonb),

('Samsung Galaxy Watch6 Classic', 'samsung-watch6-classic', 'Классические умные часы с вращающимся безелем', 35990, 39990, 17, 5, 2, 4.7, 123, true, false,
 '{"size": ["43mm", "47mm"], "gps": true, "water_resistant": true, "battery": "40 часов", "color": ["Черный", "Серебристый"]}'::jsonb),

-- Игровые приставки
('Sony PlayStation 5 Slim', 'ps5-slim', 'Игровая приставка нового поколения', 54990, 59990, 12, 7, 4, 4.9, 890, true, true,
 '{"storage": "1TB", "color": "Белый", "includes": "DualSense контроллер"}'::jsonb),

('Microsoft Xbox Series X', 'xbox-series-x', 'Самая мощная игровая приставка Microsoft', 54990, 59990, 8, 7, 15, 4.8, 567, true, true,
 '{"storage": "1TB", "color": "Черный", "includes": "Xbox контроллер"}'::jsonb),

('Nintendo Switch OLED', 'nintendo-switch-oled', 'Портативная игровая консоль с OLED экраном', 32990, 34990, 15, 7, 9, 4.7, 345, true, false,
 '{"screen": "7 OLED", "storage": "64GB", "color": ["Белая", "Красная/синяя"]}'::jsonb);

-- Добавляем изображения для товаров
INSERT INTO product_images (product_id, image_url, is_main, sort_order) VALUES
-- iPhone 15 Pro Max
(1, '/images/products/iphone-15-pro-max-1.jpg', true, 1),
(1, '/images/products/iphone-15-pro-max-2.jpg', false, 2),
(1, '/images/products/iphone-15-pro-max-3.jpg', false, 3),

-- iPhone 15 Pro
(2, '/images/products/iphone-15-pro-1.jpg', true, 1),
(2, '/images/products/iphone-15-pro-2.jpg', false, 2),

-- iPhone 15
(3, '/images/products/iphone-15-1.jpg', true, 1),
(3, '/images/products/iphone-15-2.jpg', false, 2),

-- Samsung S24 Ultra
(4, '/images/products/s24-ultra-1.jpg', true, 1),
(4, '/images/products/s24-ultra-2.jpg', false, 2),

-- MacBook Pro
(10, '/images/products/macbook-pro-1.jpg', true, 1),
(10, '/images/products/macbook-pro-2.jpg', false, 2),
(10, '/images/products/macbook-pro-3.jpg', false, 3),

-- PlayStation 5
(25, '/images/products/ps5-1.jpg', true, 1),
(25, '/images/products/ps5-2.jpg', false, 2);

-- Добавляем тестового пользователя
INSERT INTO users (email, password_hash, first_name, last_name, phone, role) VALUES
('admin@techmarket.ru', '$2a$10$K.8g5s9zXv8yQq3Z1vW5zO5yQq3Z1vW5zO5yQq3Z1vW5zO5yQq3', 'Админ', 'Админов', '+7 (999) 123-45-67', 'admin'),
('user@test.ru', '$2a$10$K.8g5s9zXv8yQq3Z1vW5zO5yQq3Z1vW5zO5yQq3Z1vW5zO5yQq3', 'Иван', 'Петров', '+7 (999) 765-43-21', 'user'),
('maria@test.ru', '$2a$10$K.8g5s9zXv8yQq3Z1vW5zO5yQq3Z1vW5zO5yQq3Z1vW5zO5yQq3', 'Мария', 'Иванова', '+7 (999) 555-66-77', 'user');

-- Добавляем корзины
INSERT INTO carts (user_id) VALUES
(1), (2), (3);

-- Добавляем товары в корзину
INSERT INTO cart_items (cart_id, product_id, quantity) VALUES
(2, 1, 1),  -- Пользователь Иван добавил iPhone 15 Pro Max
(2, 10, 1), -- И MacBook Pro
(3, 25, 2); -- Мария добавила 2 PlayStation 5

-- Добавляем заказы
INSERT INTO orders (user_id, order_number, status, total_amount, payment_method, shipping_address, phone) VALUES
(2, 'ORD-2024-001', 'delivered', 459980, 'card', 'г. Москва, ул. Тверская, д. 1, кв. 5', '+7 (999) 765-43-21'),
(2, 'ORD-2024-002', 'shipped', 24990, 'card', 'г. Москва, ул. Тверская, д. 1, кв. 5', '+7 (999) 765-43-21'),
(3, 'ORD-2024-003', 'pending', 109980, 'cash', 'г. Санкт-Петербург, Невский пр., д. 10, кв. 15', '+7 (999) 555-66-77');

-- Добавляем элементы заказов
INSERT INTO order_items (order_id, product_id, product_name, price, quantity, total) VALUES
(1, 1, 'Apple iPhone 15 Pro Max 256GB', 129990, 2, 259980),
(1, 4, 'Samsung Galaxy S24 Ultra 512GB', 119990, 1, 119990),
(1, 10, 'MacBook Pro 14" M3 Pro 512GB', 219990, 1, 219990),
(2, 20, 'Apple AirPods Pro 2', 24990, 1, 24990),
(3, 25, 'Sony PlayStation 5 Slim', 54990, 2, 109980);

-- Добавляем отзывы
INSERT INTO reviews (product_id, user_id, rating, comment) VALUES
(1, 2, 5, 'Отличный телефон! Батарея держит долго, камера шикарная.'),
(1, 3, 5, 'Лучший смартфон на рынке! Титан выглядит премиально.'),
(4, 2, 4, 'Хороший телефон, но AI функции пока сыроваты.'),
(10, 3, 5, 'MacBook Pro - зверь! Работает очень быстро, экран великолепный.'),
(20, 2, 5, 'Лучшие наушники! Шумоподавление на высоте.'),
(25, 3, 4, 'PS5 отличная, но хотелось бы больше игр эксклюзивов.');

-- Добавляем избранное
INSERT INTO wishlist (user_id, product_id) VALUES
(2, 10), (2, 20), (3, 1), (3, 25);

-- Проверяем результаты
SELECT 'База данных успешно заполнена!' as message;
SELECT COUNT(*) as "Всего товаров" FROM products;
SELECT COUNT(*) as "Всего категорий" FROM categories;
SELECT COUNT(*) as "Всего брендов" FROM brands;
SELECT COUNT(*) as "Всего пользователей" FROM users;