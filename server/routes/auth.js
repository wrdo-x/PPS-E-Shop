const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { authenticateToken } = require("../middleware/auth");

// Публичные маршруты
router.post(
  "/register",
  authController.validateRegister,
  authController.register,
);
router.post("/login", authController.login);
router.post("/refresh", authController.refresh);

// Защищенные маршруты (требуют авторизации)
router.get("/profile", authenticateToken, authController.getProfile);
router.put(
  "/profile",
  authenticateToken,
  authController.validateUpdateProfile,
  authController.updateProfile,
);
router.put("/orders/:id/cancel", authenticateToken, authController.cancelOwnOrder);
router.put("/orders/:id/edit", authenticateToken, authController.editOwnOrder);

module.exports = router;
