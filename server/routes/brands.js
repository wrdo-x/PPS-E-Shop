const express = require("express");
const router = express.Router();
const pool = require("../config/database");

// Получить все бренды
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, country FROM brands ORDER BY name",
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Ошибка при получении брендов:", error);
    res.status(500).json({ error: "Ошибка сервера" });
  }
});

module.exports = router;
