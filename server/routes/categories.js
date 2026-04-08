const express = require("express");
const router = express.Router();
const pool = require("../config/database");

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

// Получить все категории
router.get("/", async (req, res) => {
  try {
    const withSchema = await hasColumn("categories", "spec_schema");
    const sql = withSchema
      ? "SELECT id, name, slug, spec_schema FROM categories ORDER BY name"
      : "SELECT id, name, slug, NULL::jsonb AS spec_schema FROM categories ORDER BY name";
    const result = await pool.query(sql);
    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка при получении категорий:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
});

module.exports = router;
