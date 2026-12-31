const service = require('../services/announcement.service');

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    if (!err.status) console.error(err);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
  }
};

exports.list = handle(async (req, res) => {
  const [items, total] = await Promise.all([service.list(req.query), service.count()]);
  res.set("X-Total-Count", String(total));
  res.json(items);
});
exports.create = handle(async (req, res) => res.status(201).json(await service.create(req.body)));
exports.update = handle(async (req, res) => res.json(await service.update(req.params.id, req.body)));
exports.remove = handle(async (req, res) => {
  await service.remove(req.params.id);
  res.status(204).end();
});
