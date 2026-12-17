const express = require("express");
const { getPublicStats } = require("../controllers/statController");

const router = express.Router();

router.get("/public", getPublicStats);

module.exports = router;
