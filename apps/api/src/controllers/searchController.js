const Search = require("../repositories/search.repository");
const catchAsync = require("../utils/catchAsync");

const globalSearch = catchAsync(async (req, res) => {
  const result = await Search.searchByRole({
    userId: req.user.id,
    role: req.user.role,
    q: req.query.q || req.query.keyword || "",
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

module.exports = { globalSearch };
