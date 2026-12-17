const Stats = require("../repositories/stat.repository");
const catchAsync = require("../utils/catchAsync");

const getPublicStats = catchAsync(async (req, res) => {
  const stats = await Stats.getLandingStats();

  res.status(200).json({
    success: true,
    data: stats,
  });
});

module.exports = {
  getPublicStats,
};
