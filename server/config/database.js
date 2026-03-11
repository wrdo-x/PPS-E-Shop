const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Проверка подключения
pool.connect((err, client, release) => {
  if (err) {
    console.error("❌ Ошибка подключения к базе данных:", err.stack);
  } else {
    console.log("✅ Успешно подключено к PostgreSQL");
    release();
  }
});

module.exports = pool;
