const service = require("../services/testimonial.service");

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (!err.status) console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : "Server error" });
  }
};

exports.create = handle(async (req, res) =>
  res.status(201).json(await service.create(req.user, req.body)));
exports.getMine = handle(async (req, res) => res.json(await service.getMine(req.user.id)));
exports.getEligibility = handle(async (req, res) =>
  res.json(await service.checkEligibility(req.user.id)));
exports.updateMine = handle(async (req, res) =>
  res.json(await service.updateMine(req.user, req.body)));
exports.withdraw = handle(async (req, res) => {
  await service.withdraw(req.user.id);
  res.status(204).end();
});
exports.listApproved = handle(async (_req, res) => res.json(await service.listApproved()));
exports.listAdmin = handle(async (req, res) => res.json(await service.listAdmin(req.query.status)));
exports.review = handle(async (req, res) =>
  res.json(await service.review(req.params.id, req.body.status)));
exports.remove = handle(async (req, res) => {
  await service.remove(req.params.id);
  res.status(204).end();
});
