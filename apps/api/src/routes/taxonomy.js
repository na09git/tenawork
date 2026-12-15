const express = require("express");
const Taxonomy = require("../repositories/taxonomy.repository");
const { requireAuth } = require("../middleware/auth.middleware");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");

const router = express.Router();

router.use(requireAuth);

router.get(
  "/",
  catchAsync(async (req, res, next) => {
    const rawCategory = req.query.category
      ? String(req.query.category).trim().toLowerCase()
      : "";

    if (rawCategory && !Taxonomy.TAXONOMY_CATEGORIES.includes(rawCategory)) {
      return next(
        new ApiError(
          `category must be one of: ${Taxonomy.TAXONOMY_CATEGORIES.join(", ")}`,
          400,
        ),
      );
    }

    const terms = await Taxonomy.listActivePublicTerms({
      category: rawCategory || undefined,
    });

    res.status(200).json({
      success: true,
      data: terms,
    });
  }),
);

module.exports = router;
