const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");
const catalogAdminController = require("../controllers/catalogAdminController");
const productController = require("../controllers/productController");
const heroController = require("../controllers/heroController");
const promotionController = require("../controllers/promotionController");
const { authenticateToken, authorizeAdmin } = require("../middleware/auth");
const upload = require("../middleware/upload");

// Все маршруты админки требуют авторизации и прав администратора
router.use(authenticateToken, authorizeAdmin);

// Статистика
router.get("/stats", adminController.getStats);

// Категории и бренды (каталог) — сначала точные пути, затем :id
router.post(
  "/categories/import-json",
  catalogAdminController.importCategoriesJson,
);
router.post("/categories", catalogAdminController.createCategory);
router.put(
  "/categories/:id/spec-schema",
  catalogAdminController.updateCategorySpecSchema,
);
router.delete("/categories/:id", catalogAdminController.deleteCategory);

router.post("/brands/import-json", catalogAdminController.importBrandsJson);
router.post("/brands", catalogAdminController.createBrand);
router.delete("/brands/:id", catalogAdminController.deleteBrand);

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
router.put("/orders/:id/edit", adminController.editOrder);

// Временные скидки на товары
router.get("/promotions", promotionController.getPromotions);
router.post("/promotions", promotionController.createPromotion);
router.delete("/promotions/:id", promotionController.cancelPromotion);

// Hero banner (кастомные слайды)
router.get("/hero/slides", heroController.getHeroSlidesAdmin);
router.post("/hero/slides", upload.single("image"), heroController.addHeroCustomSlide);
router.delete("/hero/slides/:id", heroController.deleteHeroCustomSlide);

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
