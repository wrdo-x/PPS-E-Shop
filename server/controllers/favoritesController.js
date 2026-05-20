const pool = require("../config/database");

const getFavoriteIds = async (req, res) => {
  try {
    const userId = req.user?.id;
    const result = await pool.query(
      `SELECT product_id FROM favorites WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId],
    );
    const productIds = result.rows.map((r) => Number(r.product_id));
    return res.json({ productIds });
  } catch (error) {
    console.error("getFavoriteIds:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

const getFavorites = async (req, res) => {
  try {
    const userId = req.user?.id;
    const result = await pool.query(
      `SELECT
         p.id,
         p.name,
         p.price,
         p.old_price,
         p.quantity > 0 AS in_stock,
         p.rating,
         p.review_count,
         f.created_at AS favorited_at,
         COALESCE(
           (SELECT image_url FROM product_images WHERE product_id = p.id AND is_main = true LIMIT 1),
           '/images/placeholder.jpg'
         ) AS image
       FROM favorites f
       JOIN products p ON p.id = f.product_id
       WHERE f.user_id = $1 AND p.is_active = true
       ORDER BY f.created_at DESC`,
      [userId],
    );
    return res.json({ products: result.rows });
  } catch (error) {
    console.error("getFavorites:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

const toggleFavorite = async (req, res) => {
  try {
    const userId = req.user?.id;
    const productId = Number(req.params.productId);
    if (!Number.isFinite(productId) || productId <= 0) {
      return res.status(400).json({ error: "Некорректный id товара" });
    }

    const product = await pool.query(
      `SELECT id FROM products WHERE id = $1 AND is_active = true LIMIT 1`,
      [productId],
    );
    if (!product.rows.length) {
      return res.status(404).json({ error: "Товар не найден" });
    }

    const existing = await pool.query(
      `SELECT 1 FROM favorites WHERE user_id = $1 AND product_id = $2 LIMIT 1`,
      [userId, productId],
    );

    if (existing.rows.length) {
      await pool.query(
        `DELETE FROM favorites WHERE user_id = $1 AND product_id = $2`,
        [userId, productId],
      );
      return res.json({ favorited: false, productId });
    }

    await pool.query(
      `INSERT INTO favorites (user_id, product_id) VALUES ($1, $2)`,
      [userId, productId],
    );
    return res.json({ favorited: true, productId });
  } catch (error) {
    console.error("toggleFavorite:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

module.exports = {
  getFavoriteIds,
  getFavorites,
  toggleFavorite,
};
