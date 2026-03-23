const pool = require("../config/database");

// Получить все товары
const getProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      minPrice,
      maxPrice,
      sort = "popular",
      includeInactive = false,
    } = req.query;

    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        p.*,
        c.name as category_name,
        COALESCE(
          (SELECT image_url FROM product_images WHERE product_id = p.id AND is_main = true LIMIT 1),
          '/images/placeholder.jpg'
        ) as image
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
    `;

    if (!includeInactive || includeInactive === "false") {
      query += ` WHERE p.is_active = true`;
    } else {
      query += ` WHERE 1=1`; // Заглушка, чтобы можно было добавлять AND
    }

    const queryParams = [];
    let paramIndex = 1;

    // Добавляем фильтры
    if (category) {
      query += ` AND p.category_id = $${paramIndex}`;
      queryParams.push(category);
      paramIndex++;
    }

    if (minPrice) {
      query += ` AND p.price >= $${paramIndex}`;
      queryParams.push(minPrice);
      paramIndex++;
    }

    if (maxPrice) {
      query += ` AND p.price <= $${paramIndex}`;
      queryParams.push(maxPrice);
      paramIndex++;
    }

    // Сортировка
    switch (sort) {
      case "price_asc":
        query += " ORDER BY p.price ASC";
        break;
      case "price_desc":
        query += " ORDER BY p.price DESC";
        break;
      case "rating":
        query += " ORDER BY p.rating DESC";
        break;
      case "newest":
        query += " ORDER BY p.created_at DESC";
        break;
      default: // popular
        query += " ORDER BY p.review_count DESC";
    }

    // Пагинация
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(limit, offset);

    // Получаем товары
    const productsResult = await pool.query(query, queryParams);

    // Получаем общее количество товаров
    let countQuery = "SELECT COUNT(*) FROM products WHERE is_active = true";
    const countResult = await pool.query(countQuery);
    const totalItems = parseInt(countResult.rows[0].count);

    res.json({
      products: productsResult.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalItems / limit),
        totalItems,
        limit: parseInt(limit),
      },
    });
  } catch (error) {
    console.error("Ошибка при получении товаров:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

/**
 * POST body: { items: [{ id: productId, quantity?: number }] }
 * Возвращает актуальные остатки с БД и флаги достаточности (для корзины / оформления).
 * Решение гонки «последняя единица»: окончательная проверка только при создании заказа
 * в транзакции с SELECT ... FOR UPDATE (см. будущий checkout).
 */
const validateCartStock = async (req, res) => {
  try {
    const { items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.json({ items: [], allOk: true });
    }

    const ids = [
      ...new Set(
        items
          .map((i) => Number(i?.id))
          .filter((id) => Number.isFinite(id) && id > 0),
      ),
    ];
    if (ids.length === 0) {
      return res.json({ items: [], allOk: true });
    }

    const result = await pool.query(
      `SELECT id, quantity FROM products WHERE id = ANY($1::int[]) AND is_active = true`,
      [ids],
    );
    const byId = new Map(
      result.rows.map((r) => [r.id, Math.max(0, parseInt(r.quantity, 10) || 0)]),
    );

    const out = items.map((row) => {
      const id = Number(row?.id);
      const asked = Math.max(0, Math.floor(Number(row?.quantity) || 0));
      if (!Number.isFinite(id) || id <= 0) {
        return { id: row?.id, asked, available: 0, ok: false };
      }
      const available = byId.has(id) ? byId.get(id) : 0;
      const ok = available > 0 && asked <= available;
      return { id, asked, available, ok };
    });

    const allOk = out.length > 0 && out.every((x) => x.ok);

    res.json({ items: out, allOk });
  } catch (error) {
    console.error("validateCartStock:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

// Получить один товар
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        p.*,
        c.name as category_name,
        b.name as brand_name,
        COALESCE(
          (
            SELECT json_agg(pi.image_url ORDER BY pi.is_main DESC, pi.id ASC)
            FROM product_images pi
            WHERE pi.product_id = p.id
          ),
          '[]'::json
        ) as images
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN brands b ON p.brand_id = b.id
      WHERE p.id = $1 AND p.is_active = true
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Товар не найден" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Ошибка при получении товара:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

// Поиск товаров
const searchProducts = async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || q.length < 2) {
      return res.json({ products: [] });
    }

    const query = `
      SELECT 
        p.id,
        p.name,
        p.price,
        p.old_price,
        p.quantity > 0 as in_stock,
        COALESCE(
          (SELECT image_url FROM product_images WHERE product_id = p.id AND is_main = true LIMIT 1),
          '/images/placeholder.jpg'
        ) as image
      FROM products p
      WHERE 
        p.is_active = true 
        AND p.name ILIKE $1
      ORDER BY 
        CASE 
          WHEN p.name ILIKE $2 THEN 1
          ELSE 2
        END,
        p.rating DESC
      LIMIT 10
    `;

    const searchPattern = `%${q}%`;
    const startsWithPattern = `${q}%`;

    const result = await pool.query(query, [searchPattern, startsWithPattern]);

    res.json({ products: result.rows });
  } catch (error) {
    console.error("Ошибка при поиске:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

// Получить популярные товары
const getFeaturedProducts = async (req, res) => {
  try {
    const query = `
      SELECT 
        p.id,
        p.name,
        p.price,
        p.old_price,
        p.quantity,
        p.quantity > 0 as in_stock,
        p.rating,
        p.review_count,
        COALESCE(
          (SELECT image_url FROM product_images WHERE product_id = p.id AND is_main = true LIMIT 1),
          '/images/placeholder.jpg'
        ) as image
      FROM products p
      WHERE p.is_active = true
      ORDER BY p.rating DESC, p.review_count DESC
      LIMIT 8
    `;

    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка при получении популярных товаров:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
};

module.exports = {
  getProducts,
  getProductById,
  searchProducts,
  getFeaturedProducts,
  validateCartStock,
};
