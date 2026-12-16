const { query } = require("express-validator");
const validate = require("../middleware/validate");
const { TAXONOMY_CATEGORIES } = require("../repositories/taxonomy.repository");

const getTaxonomyValidation = validate([
    query("category")
        .optional()
        .trim()
        .toLowerCase()
        .isIn(TAXONOMY_CATEGORIES)
        .withMessage(
            `category must be one of: ${TAXONOMY_CATEGORIES.join(", ")}`,
        ),
]);

module.exports = {
    getTaxonomyValidation,
};
