const Taxonomy = require("../repositories/taxonomy.repository");
const catchAsync = require("../utils/catchAsync");

const getTaxonomyTerms = catchAsync(async (req, res) => {
    const category = req.query.category || undefined;

    const terms = await Taxonomy.listActivePublicTerms({ category });

    res.status(200).json({
        success: true,
        data: terms,
    });
});

module.exports = {
    getTaxonomyTerms,
};
