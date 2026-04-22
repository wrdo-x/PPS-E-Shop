const pool = require("../config/database");
const { specNumericExpr, specTextExpr } = require("../utils/specificationsSql");

/** Ключи из spec_schema категории и тип поля (для фильтров и сортировки). */
async function getCategorySpecMeta(categoryId) {
  const id = Number(categoryId);
  if (!Number.isFinite(id) || id <= 0) {
    return { allowed: new Set(), fieldTypes: new Map() };
  }
  const r = await pool.query(
    "SELECT spec_schema FROM categories WHERE id = $1 LIMIT 1",
    [id],
  );
  const fields = Array.isArray(r.rows[0]?.spec_schema?.fields)
    ? r.rows[0].spec_schema.fields
    : [];
  const allowed = new Set();
  const fieldTypes = new Map();
  for (const f of fields) {
    const k = String(f?.key || "").trim();
    if (!/^[a-zA-Z0-9_]{1,50}$/.test(k)) continue;
    allowed.add(k);
    const t =
      String(f?.type || "").toLowerCase() === "enum" ? "enum" : "number";
    fieldTypes.set(k, t);
  }
  return { allowed, fieldTypes };
}

// Получить все товары
const getProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      brand,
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

    if (brand) {
      query += ` AND p.brand_id = $${paramIndex}`;
      queryParams.push(brand);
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

    // Schema-driven spec filters: spec_<key>_min / spec_<key>_max / spec_<key>=a,b,c
    const categoryId = category ? Number(category) : null;
    const cid =
      Number.isFinite(categoryId) && categoryId > 0 ? categoryId : null;
    const { allowed, fieldTypes } = cid
      ? await getCategorySpecMeta(cid)
      : { allowed: new Set(), fieldTypes: new Map() };

    for (const [rawKey, rawValue] of Object.entries(req.query || {})) {
      if (!rawKey.startsWith("spec_")) continue;
      const value = String(rawValue ?? "").trim();
      if (!value) continue;

      // spec_<key>_min / spec_<key>_max
      const m = rawKey.match(/^spec_([a-zA-Z0-9_]{1,50})_(min|max)$/);
      if (m) {
        const key = m[1];
        const kind = m[2];
        if (!allowed.has(key)) continue;
        query += ` AND ${specNumericExpr("p", key)} ${kind === "min" ? ">=" : "<="} $${paramIndex}`;
        queryParams.push(value);
        paramIndex++;
        continue;
      }

      // spec_<key>=значения через запятую: enum — текст, число — по numeric
      const e = rawKey.match(/^spec_([a-zA-Z0-9_]{1,50})$/);
      if (e) {
        const key = e[1];
        if (!allowed.has(key)) continue;
        const parts = value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 30);
        if (!parts.length) continue;
        const ft = fieldTypes.get(key) || "number";
        if (ft === "enum") {
          if (parts.length === 1) {
            query += ` AND ${specTextExpr("p", key)} = $${paramIndex}`;
            queryParams.push(parts[0]);
            paramIndex++;
          } else {
            query += ` AND ${specTextExpr("p", key)} = ANY($${paramIndex})`;
            queryParams.push(parts);
            paramIndex++;
          }
        } else {
          const nums = parts
            .map((p) => Number(p))
            .filter((n) => Number.isFinite(n));
          if (!nums.length) continue;
          if (nums.length === 1) {
            query += ` AND ${specNumericExpr("p", key)} = $${paramIndex}`;
            queryParams.push(nums[0]);
            paramIndex++;
          } else {
            query += ` AND ${specNumericExpr("p", key)} = ANY($${paramIndex}::numeric[])`;
            queryParams.push(nums);
            paramIndex++;
          }
        }
      }
    }

    // Сортировка: базовая или по полю схемы spec_<key>_asc|desc (нужна выбранная категория)
    const sortStr = String(sort || "popular");
    const specSortM = sortStr.match(/^spec_([a-zA-Z0-9_]{1,50})_(asc|desc)$/);
    let specOrder = null;
    if (specSortM && cid && allowed.has(specSortM[1])) {
      const sk = specSortM[1];
      const dir = specSortM[2] === "asc" ? "ASC" : "DESC";
      const ft = fieldTypes.get(sk) || "number";
      specOrder =
        ft === "enum"
          ? `${specTextExpr("p", sk)} ${dir} NULLS LAST`
          : `${specNumericExpr("p", sk)} ${dir} NULLS LAST`;
    }

    if (specOrder) {
      query += ` ORDER BY ${specOrder}, p.id ASC`;
    } else {
      switch (sortStr) {
        case "price_asc":
          query += " ORDER BY p.price ASC, p.id ASC";
          break;
        case "price_desc":
          query += " ORDER BY p.price DESC, p.id ASC";
          break;
        case "rating":
          query += " ORDER BY p.rating DESC, p.id ASC";
          break;
        case "newest":
          query += " ORDER BY p.created_at DESC, p.id ASC";
          break;
        default:
          query += " ORDER BY p.review_count DESC, p.id ASC";
      }
    }

    // Пагинация
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(limit, offset);

    // Получаем товары
    const productsResult = await pool.query(query, queryParams);

    // Получаем общее количество товаров (с учётом фильтров)
    let countQuery = `
      SELECT COUNT(*)::int AS c
      FROM products p
      WHERE 1=1
    `;
    const countParams = [];
    let ci = 1;
    if (!includeInactive || includeInactive === "false") {
      countQuery += ` AND p.is_active = true`;
    }
    if (category) {
      countQuery += ` AND p.category_id = $${ci++}`;
      countParams.push(category);
    }
    if (brand) {
      countQuery += ` AND p.brand_id = $${ci++}`;
      countParams.push(brand);
    }
    if (minPrice) {
      countQuery += ` AND p.price >= $${ci++}`;
      countParams.push(minPrice);
    }
    if (maxPrice) {
      countQuery += ` AND p.price <= $${ci++}`;
      countParams.push(maxPrice);
    }
    for (const [rawKey, rawValue] of Object.entries(req.query || {})) {
      if (!rawKey.startsWith("spec_")) continue;
      const value = String(rawValue ?? "").trim();
      if (!value) continue;

      const m = rawKey.match(/^spec_([a-zA-Z0-9_]{1,50})_(min|max)$/);
      if (m) {
        const key = m[1];
        const kind = m[2];
        if (!allowed.has(key)) continue;
        countQuery += ` AND ${specNumericExpr("p", key)} ${kind === "min" ? ">=" : "<="} $${ci++}`;
        countParams.push(value);
        continue;
      }

      const e = rawKey.match(/^spec_([a-zA-Z0-9_]{1,50})$/);
      if (e) {
        const key = e[1];
        if (!allowed.has(key)) continue;
        const parts = value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 30);
        if (!parts.length) continue;
        const ft = fieldTypes.get(key) || "number";
        if (ft === "enum") {
          if (parts.length === 1) {
            countQuery += ` AND ${specTextExpr("p", key)} = $${ci++}`;
            countParams.push(parts[0]);
          } else {
            countQuery += ` AND ${specTextExpr("p", key)} = ANY($${ci++})`;
            countParams.push(parts);
          }
        } else {
          const nums = parts
            .map((p) => Number(p))
            .filter((n) => Number.isFinite(n));
          if (!nums.length) continue;
          if (nums.length === 1) {
            countQuery += ` AND ${specNumericExpr("p", key)} = $${ci++}`;
            countParams.push(nums[0]);
          } else {
            countQuery += ` AND ${specNumericExpr("p", key)} = ANY($${ci++}::numeric[])`;
            countParams.push(nums);
          }
        }
      }
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalItems = parseInt(countResult.rows[0]?.c, 10) || 0;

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
        c.spec_schema as category_spec_schema,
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

const getProductReviews = async (req, res) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isFinite(productId) || productId <= 0) {
      return res.status(400).json({ error: "Некорректный id товара" });
    }

    const result = await pool.query(
      `SELECT
         r.id,
         r.product_id,
         r.user_id,
         r.rating,
         r.comment,
         r.created_at,
         u.first_name,
         u.last_name
       FROM reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.product_id = $1
       ORDER BY r.created_at DESC`,
      [productId],
    );

    return res.json({ reviews: result.rows });
  } catch (error) {
    console.error("Ошибка при получении отзывов товара:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

const addProductReview = async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const userId = Number(req.user?.id);
    const ratingNum = Number(req.body?.rating);
    const comment = String(req.body?.comment || "").trim();

    if (!Number.isFinite(productId) || productId <= 0) {
      return res.status(400).json({ error: "Некорректный id товара" });
    }
    if (!Number.isFinite(userId) || userId <= 0) {
      return res.status(401).json({ error: "Требуется авторизация" });
    }
    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: "Оценка должна быть от 1 до 5" });
    }
    if (!comment) {
      return res.status(400).json({ error: "Текст отзыва обязателен" });
    }

    const productCheck = await pool.query(
      "SELECT id FROM products WHERE id = $1 AND is_active = true LIMIT 1",
      [productId],
    );
    if (!productCheck.rows.length) {
      return res.status(404).json({ error: "Товар не найден" });
    }

    const existing = await pool.query(
      "SELECT id FROM reviews WHERE product_id = $1 AND user_id = $2 LIMIT 1",
      [productId, userId],
    );
    if (existing.rows.length) {
      return res
        .status(409)
        .json({ error: "Вы уже оставили отзыв. Используйте редактирование." });
    }

    const inserted = await pool.query(
      `INSERT INTO reviews (product_id, user_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       RETURNING id, product_id, user_id, rating, comment, created_at`,
      [productId, userId, ratingNum, comment],
    );

    await pool.query(
      `UPDATE products p
       SET review_count = COALESCE(t.cnt, 0),
           rating = COALESCE(t.avg_rating, 0)
       FROM (
         SELECT product_id,
                COUNT(*)::int AS cnt,
                ROUND(AVG(rating)::numeric, 2) AS avg_rating
         FROM reviews
         WHERE product_id = $1
         GROUP BY product_id
       ) t
       WHERE p.id = t.product_id`,
      [productId],
    );

    return res.status(201).json({ review: inserted.rows[0] });
  } catch (error) {
    console.error("Ошибка при добавлении отзыва:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

const updateProductReview = async (req, res) => {
  try {
    const productId = Number(req.params.id);
    const reviewId = Number(req.params.reviewId);
    const userId = Number(req.user?.id);
    const ratingNum = Number(req.body?.rating);
    const comment = String(req.body?.comment || "").trim();

    if (!Number.isFinite(productId) || productId <= 0) {
      return res.status(400).json({ error: "Некорректный id товара" });
    }
    if (!Number.isFinite(reviewId) || reviewId <= 0) {
      return res.status(400).json({ error: "Некорректный id отзыва" });
    }
    if (!Number.isFinite(userId) || userId <= 0) {
      return res.status(401).json({ error: "Требуется авторизация" });
    }
    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: "Оценка должна быть от 1 до 5" });
    }
    if (!comment) {
      return res.status(400).json({ error: "Текст отзыва обязателен" });
    }

    const updated = await pool.query(
      `UPDATE reviews
       SET rating = $1,
           comment = $2
       WHERE id = $3
         AND product_id = $4
         AND user_id = $5
       RETURNING id, product_id, user_id, rating, comment, created_at`,
      [ratingNum, comment, reviewId, productId, userId],
    );

    if (!updated.rows.length) {
      return res.status(404).json({ error: "Отзыв не найден или недоступен" });
    }

    await pool.query(
      `UPDATE products p
       SET review_count = COALESCE(t.cnt, 0),
           rating = COALESCE(t.avg_rating, 0)
       FROM (
         SELECT product_id,
                COUNT(*)::int AS cnt,
                ROUND(AVG(rating)::numeric, 2) AS avg_rating
         FROM reviews
         WHERE product_id = $1
         GROUP BY product_id
       ) t
       WHERE p.id = t.product_id`,
      [productId],
    );

    return res.json({ review: updated.rows[0] });
  } catch (error) {
    console.error("Ошибка при редактировании отзыва:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

module.exports = {
  getProducts,
  getProductById,
  searchProducts,
  getFeaturedProducts,
  validateCartStock,
  getProductReviews,
  addProductReview,
  updateProductReview,
};
