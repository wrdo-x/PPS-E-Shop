const pool = require("../config/database");

function roundPrice(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.max(0, Math.round(n));
}

function calcDiscountedPrice(basePrice, discountType, discountValue) {
  const base = Number(basePrice);
  const value = Number(discountValue);
  if (!Number.isFinite(base) || base < 0) return 0;
  if (!Number.isFinite(value) || value <= 0) return roundPrice(base);

  if (discountType === "percent") {
    const pct = Math.min(99, Math.max(1, value));
    return roundPrice(base * (1 - pct / 100));
  }
  return roundPrice(Math.max(0, base - value));
}

async function applyPromotionToProduct(client, promotion) {
  const priceBefore = roundPrice(promotion.price_before);
  const newPrice = calcDiscountedPrice(
    priceBefore,
    promotion.discount_type,
    promotion.discount_value,
  );
  await client.query(
    `UPDATE products
     SET price = $1,
         old_price = $2,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $3`,
    [newPrice, priceBefore, promotion.product_id],
  );
}

async function revertPromotionFromProduct(client, promotion) {
  const priceBefore = roundPrice(promotion.price_before);
  await client.query(
    `UPDATE products
     SET price = $1,
         old_price = NULL,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2`,
    [priceBefore, promotion.product_id],
  );
}

async function activatePromotion(client, promo) {
  await applyPromotionToProduct(client, promo);
  await client.query(
    `UPDATE product_promotions
     SET status = 'active', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [promo.id],
  );
}

async function expirePromotion(client, promo) {
  await revertPromotionFromProduct(client, promo);
  await client.query(
    `UPDATE product_promotions
     SET status = 'ended', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [promo.id],
  );
}

/**
 * Activates due scheduled promos and ends expired ones.
 * Call before product reads/writes that depend on current price.
 */
async function syncPromotions(client = pool) {
  const ownClient = !client;
  const db = ownClient ? await pool.connect() : client;

  try {
    if (ownClient) await db.query("BEGIN");

    const toActivate = await db.query(
      `SELECT *
       FROM product_promotions
       WHERE status = 'scheduled'
         AND starts_at <= CURRENT_TIMESTAMP
         AND ends_at > CURRENT_TIMESTAMP
       ORDER BY starts_at ASC, id ASC
       FOR UPDATE`,
    );

    for (const row of toActivate.rows) {
      await activatePromotion(db, row);
    }

    const toEnd = await db.query(
      `SELECT *
       FROM product_promotions
       WHERE status = 'active'
         AND ends_at <= CURRENT_TIMESTAMP
       ORDER BY id ASC
       FOR UPDATE`,
    );

    for (const row of toEnd.rows) {
      await expirePromotion(db, row);
    }

    if (ownClient) await db.query("COMMIT");
  } catch (error) {
    if (ownClient) await db.query("ROLLBACK");
    throw error;
  } finally {
    if (ownClient) db.release();
  }
}

module.exports = {
  roundPrice,
  calcDiscountedPrice,
  syncPromotions,
  applyPromotionToProduct,
  revertPromotionFromProduct,
};
