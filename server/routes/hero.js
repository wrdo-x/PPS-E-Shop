const express = require("express");
const router = express.Router();
const heroController = require("../controllers/heroController");

router.get("/slides", heroController.getHeroSlides);

module.exports = router;
