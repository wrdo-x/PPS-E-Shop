const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");

// GET /api/products - все товары
router.get("/", productController.getProducts);

// GET /api/products/search - поиск
router.get("/search", productController.searchProducts);

// GET /api/products/featured - популярные
router.get("/featured", productController.getFeaturedProducts);

// GET /api/products/:id - один товар
router.get("/:id", productController.getProductById);

module.exports = router;
