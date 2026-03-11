const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const productController = require("../controllers/productController");
const { authenticateToken, authorizeAdmin } = require("../middleware/auth");
const upload = require("../middleware/upload");

// Все маршруты админки требуют авторизации и прав администратора
router.use(authenticateToken, authorizeAdmin);

// Статистика
router.get("/stats", adminController.getStats);

// Управление товарами
router.post("/products", adminController.createProduct);

router.put("/products/:id", adminController.updateProduct);

router.put(
  "/products/images/:imageId/set-main",
  authenticateToken,
  authorizeAdmin,
  adminController.setMainImage,
);

router.get(
  "/products/:id",
  authenticateToken,
  authorizeAdmin,
  adminController.getProductForEdit,
);

router.delete(
  "/products/:id",
  authenticateToken,
  authorizeAdmin,
  adminController.deleteProduct,
);
router.delete(
  "/products/:id/hard",
  authenticateToken,
  authorizeAdmin,
  adminController.hardDeleteProduct,
);
router.put(
  "/products/:id/restore",
  authenticateToken,
  authorizeAdmin,
  adminController.restoreProduct,
);

// Управление заказами
router.get("/orders", adminController.getOrders);
router.put("/orders/:id/status", adminController.updateOrderStatus);

router.post(
  "/products/:id/images",
  authenticateToken,
  authorizeAdmin,
  upload.array("images", 10), // максимум 10 файлов
  adminController.uploadProductImages,
);

// Удаление изображения
router.delete(
  "/products/images/:imageId",
  authenticateToken,
  authorizeAdmin,
  adminController.deleteProductImage,
);

module.exports = router;
