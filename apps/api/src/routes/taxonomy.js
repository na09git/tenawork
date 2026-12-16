const express = require("express");
const { requireAuth } = require("../middleware/auth.middleware");
const { getTaxonomyValidation } = require("../validator/taxanomy.validator")
const { getTaxonomyTerms } = require("../controllers/taxanomyController");

const router = express.Router();

router.use(requireAuth);

router.get("/", getTaxonomyValidation, getTaxonomyTerms);

module.exports = router;
