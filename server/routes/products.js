const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");
const { authenticateToken } = require("../middleware/auth");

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
router.get("/:id/reviews", productController.getProductReviews);
router.post("/:id/reviews", authenticateToken, productController.addProductReview);
router.put(
  "/:id/reviews/:reviewId",
  authenticateToken,
  productController.updateProductReview,
);
router.delete(
  "/:id/reviews/:reviewId",
  authenticateToken,
  productController.deleteProductReview,
);
router.delete(
  "/reviews/:reviewId",
  authenticateToken,
  productController.deleteOwnReviewById,
);
router.put(
  "/:id/reviews/:reviewId/reaction",
  authenticateToken,
  productController.setReviewReaction,
);

module.exports = router;
