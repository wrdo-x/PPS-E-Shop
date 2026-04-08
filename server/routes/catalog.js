const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const { specNumericExpr, specTextExpr } = require("../utils/specificationsSql");

async function hasColumn(table, column) {
  const r = await pool.query(
    `SELECT 1
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2
     LIMIT 1`,
    [table, column],
  );
  return r.rows.length > 0;
}

/**
 * GET /api/catalog/filters?category=<id>
 * Возвращает фасеты/диапазоны для динамических фильтров каталога.
 * Schema-driven facets: price + brands + spec_schema fields.
 */
router.get("/filters", async (req, res) => {
  try {
    const { category } = req.query;
    const categoryId = category ? Number(category) : null;
    if (!categoryId || !Number.isFinite(categoryId)) {
      return res.json({
        categoryId: null,
        brands: [],
        schema: null,
        facets: { ranges: { price: null }, enums: {} },
      });
    }

    const withSchema = await hasColumn("categories", "spec_schema");
    const categorySql = withSchema
      ? "SELECT id, name, slug, spec_schema FROM categories WHERE id = $1 LIMIT 1"
      : "SELECT id, name, slug, NULL::jsonb AS spec_schema FROM categories WHERE id = $1 LIMIT 1";
    const categoryResult = await pool.query(categorySql, [categoryId]);
    const categoryRow = categoryResult.rows[0] || null;
    const schema = categoryRow?.spec_schema || null;

    const brandsResult = await pool.query(
      `SELECT DISTINCT b.id, b.name
       FROM products p
       JOIN brands b ON b.id = p.brand_id
       WHERE p.is_active = true AND p.category_id = $1
       ORDER BY b.name`,
      [categoryId],
    );

    // price range
    const priceResult = await pool.query(
      `SELECT MIN(price)::numeric AS min, MAX(price)::numeric AS max
       FROM products
       WHERE is_active = true AND category_id = $1`,
      [categoryId],
    );
    const priceMin = priceResult.rows[0]?.min;
    const priceMax = priceResult.rows[0]?.max;

    const ranges = {
      price:
        priceMin !== null && priceMax !== null
          ? { min: Number(priceMin), max: Number(priceMax) }
          : null,
    };
    const enums = {};

    const fields = Array.isArray(schema?.fields) ? schema.fields : [];
    for (const f of fields) {
      const key = String(f?.key || "").trim();
      const type = String(f?.type || "").trim();
      if (!key) continue;
      if (!/^[a-zA-Z0-9_]{1,50}$/.test(key)) continue;

      if (type === "number") {
        const numExpr = specNumericExpr("", key);
        const r = await pool.query(
          `SELECT MIN(${numExpr}) AS min, MAX(${numExpr}) AS max
           FROM products
           WHERE is_active = true AND category_id = $1
             AND ${numExpr} IS NOT NULL`,
          [categoryId],
        );
        const mn = r.rows[0]?.min;
        const mx = r.rows[0]?.max;
        ranges[key] =
          mn !== null && mx !== null ? { min: Number(mn), max: Number(mx) } : null;
      }

      if (type === "enum") {
        const txtExpr = specTextExpr("", key);
        const r = await pool.query(
          `SELECT DISTINCT (${txtExpr}) AS v
           FROM products
           WHERE is_active = true AND category_id = $1
             AND ${txtExpr} IS NOT NULL
           ORDER BY v`,
          [categoryId],
        );
        enums[key] = r.rows.map((x) => x.v).filter(Boolean);
      }
    }

    return res.json({
      categoryId,
      category: categoryRow,
      brands: brandsResult.rows,
      schema,
      facets: { ranges, enums },
    });
  } catch (error) {
    console.error("catalog/filters:", error);
    return res.status(500).json({ error: "Ошибка сервера" });
  }
});

module.exports = router;

