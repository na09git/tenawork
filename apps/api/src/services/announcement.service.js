const repo = require("../repositories/announcement.repository");

const fail = (status, message) => Object.assign(new Error(message), { status });

function clean(body = {}) {
  const title = String(body.title || "").trim();
  const message = String(body.message || "").trim();
  if (!title || !message || title.length > 150) {
    throw fail(400, "Title (max 150) and message are required");
  }
  return { title, message };
}

const found = (row) => {
  if (!row) throw fail(404, "Announcement not found");
  return row;
};

exports.list = (params = {}) => {
  const { q = "", days, sort = "newest" } = params;
  if (typeof q !== "string") throw fail(400, "q must be a string");
  if (days !== undefined && !["7", "30"].includes(String(days))) {
    throw fail(400, "days must be 7 or 30");
  }
  if (!["newest", "oldest"].includes(sort)) {
    throw fail(400, "sort must be newest or oldest");
  }
  return repo.findAll({ q: q.trim(), days: days === undefined ? null : Number(days), sort });
};
exports.count = () => repo.countAll();
exports.create = async (body) => repo.create(clean(body));
exports.update = async (id, body) => found(await repo.update(id, clean(body)));
exports.remove = async (id) => found(await repo.remove(id));
