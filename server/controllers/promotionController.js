const pool = require("../config/database");
const { calcDiscountedPrice, roundPrice, syncPromotions } = require("../utils/promotions");

function toDiscountLabel(type, value) {
  if (type === "percent") return `-${Number(value)}%`;
  return `-${roundPrice(value)} ₽`;
}

const getPromotions = async (req, res) => {
  try {
    await syncPromotions();
    const result = await pool.query(
      `SELECT
         pp.*,
         p.name AS product_name,
         p.price AS current_price,
         p.old_price AS current_old_price
       FROM product_promotions pp
       JOIN products p ON p.id = pp.product_id
       WHERE pp.status IN ('scheduled', 'active')
       ORDER BY pp.starts_at DESC, pp.id DESC`,
    );
    return res.json({ promotions: result.rows });
  } catch (error) {
    console.error("getPromotions:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
};

const createPromotion = async (req, res) => {
  const client = await pool.connect();
  try {
    const productId = Number(req.body?.productId);
    const discountType =
      req.body?.discountType === "fixed" ? "fixed" : "percent";
    const discountValue = Number(req.body?.discountValue);
    const startsAt = new Date(req.body?.startsAt || Date.now());
    const endsAt = new Date(req.body?.endsAt);

    if (!Number.isFinite(productId) || productId <= 0) {
      return res.status(400).json({ error: "Выберите товар" });
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return res.status(400).json({ error: "Укажите размер скидки" });
    }
    if (discountType === "percent" && (discountValue < 1 || discountValue > 99)) {
      return res.status(400).json({ error: "Процент скидки должен быть от 1 до 99" });
    }
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
      return res.status(400).json({ error: "Некорректные даты" });
    }
    if (endsAt <= startsAt) {
      return res.status(400).json({ error: "Дата окончания должна быть позже начала" });
    }

    await client.query("BEGIN");

    const productResult = await client.query(
      `SELECT id, price, is_active
       FROM products
       WHERE id = $1
       LIMIT 1
       FOR UPDATE`,
      [productId],
    );
    if (!productResult.rows.length || !productResult.rows[0].is_active) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Товар не найден или неактивен" });
    }

    const product = productResult.rows[0];
    const priceBefore = roundPrice(product.price);
    const previewPrice = calcDiscountedPrice(
      priceBefore,
      discountType,
      discountValue,
    );
    if (previewPrice <= 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "Скидка слишком большая для текущей цены" });
    }

    const existingPromos = await client.query(
      `SELECT *
       FROM product_promotions
       WHERE product_id = $1 AND status IN ('scheduled', 'active')
       FOR UPDATE`,
      [productId],
    );
    for (const row of existingPromos.rows) {
      if (row.status === "active") {
        await client.query(
          `UPDATE products
           SET price = $1, old_price = NULL, updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [roundPrice(row.price_before), row.product_id],
        );
      }
    }
    if (existingPromos.rows.length) {
      await client.query(
        `UPDATE product_promotions
         SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
         WHERE product_id = $1 AND status IN ('scheduled', 'active')`,
        [productId],
      );
    }

    const status = startsAt <= new Date() ? "active" : "scheduled";
    const created = await client.query(
      `INSERT INTO product_promotions
         (product_id, discount_type, discount_value, price_before, starts_at, ends_at, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        productId,
        discountType,
        discountValue,
        priceBefore,
        startsAt.toISOString(),
        endsAt.toISOString(),
        status,
        req.user?.id || null,
      ],
    );

    if (status === "active") {
      await client.query(
        `UPDATE products
         SET price = $1, old_price = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [previewPrice, priceBefore, productId],
      );
    }

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Скидка создана",
      promotion: {
        ...created.rows[0],
        product_name: productResult.rows[0].name,
        discount_label: toDiscountLabel(discountType, discountValue),
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("createPromotion:", error);
    return res.status(500).json({ error: error.message || "Ошибка сервера" });
  } finally {
    client.release();
  }
};

const cancelPromotion = async (req, res) => {
  const client = await pool.connect();
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ error: "Некорректный id акции" });
    }

    await client.query("BEGIN");
    const current = await client.query(
      `SELECT *
       FROM product_promotions
       WHERE id = $1 AND status IN ('scheduled', 'active')
       LIMIT 1
       FOR UPDATE`,
      [id],
    );
    if (!current.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Акция не найдена или уже завершена" });
    }

    const promo = current.rows[0];
    if (promo.status === "active") {
      await client.query(
        `UPDATE products
         SET price = $1, old_price = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [roundPrice(promo.price_before), promo.product_id],
      );
    }
    await client.query(
      `UPDATE product_promotions
       SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [id],
    );
    await client.query("COMMIT");

    return res.json({ message: "Скидка снята, цена восстановлена" });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("cancelPromotion:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  } finally {
    client.release();
  }
};

module.exports = {
  getPromotions,
  createPromotion,
  cancelPromotion,
};
