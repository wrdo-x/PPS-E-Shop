const express = require("express");
const router = express.Router();
const paymentController = require("../controllers/paymentController");
const { authenticateToken } = require("../middleware/auth");

router.post("/create", authenticateToken, paymentController.createPayment);
router.post(
  "/orders/:orderId/topup",
  authenticateToken,
  paymentController.createOrderTopupPayment,
);
router.get(
  "/status/:orderNumber",
  authenticateToken,
  paymentController.getOrderPaymentStatus,
);
router.post("/webhook", paymentController.webhook);

module.exports = router;
