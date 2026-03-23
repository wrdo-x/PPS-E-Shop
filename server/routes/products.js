const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");

// GET /api/products - все товары
router.get("/", productController.getProducts);

// GET /api/products/search - поиск
router.get("/search", productController.searchProducts);

// GET /api/products/featured - популярные
router.get("/featured", productController.getFeaturedProducts);

// POST /api/products/validate-stock — актуальные остатки по позициям корзины
router.post("/validate-stock", productController.validateCartStock);

// GET /api/products/:id - один товар
router.get("/:id", productController.getProductById);

module.exports = router;
