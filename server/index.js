const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const productRoutes = require("./routes/products");
const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");
const categoriesRoutes = require("./routes/categories");
const brandsRoutes = require("./routes/brands");
const paymentRoutes = require("./routes/payments");
const catalogRoutes = require("./routes/catalog");
const heroRoutes = require("./routes/hero");

const errorHandler = require("./middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Маршруты
app.use("/api/products", productRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/brands", brandsRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/hero", heroRoutes);

// Базовый маршрут для проверки
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Сервер работает!" });
});

// Корневой маршрут
app.get("/", (req, res) => {
  res.json({ message: "Добро пожаловать в API магазина!" });
});

// Обработка 404
app.use((req, res) => {
  res.status(404).json({
    error: "Маршрут не найден",
    message: `Не найден маршрут ${req.method} ${req.url}`,
  });
});

// Обработка ошибок
app.use(errorHandler);

// Запуск сервера
app.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  console.log(`📡 API доступно по адресу http://localhost:${PORT}/api`);
  console.log(`🔑 Auth endpoints:`);
  console.log(`   POST http://localhost:${PORT}/api/auth/register`);
  console.log(`   POST http://localhost:${PORT}/api/auth/login`);
  console.log(`   GET  http://localhost:${PORT}/api/auth/profile`);
  console.log(`🔐 Admin endpoints:`);
  console.log(`   GET  http://localhost:${PORT}/api/admin/stats`);
});
