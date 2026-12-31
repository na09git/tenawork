const repo = require("../repositories/testimonial.repository");

const fail = (status, message) => Object.assign(new Error(message), { status });

function clean(body = {}) {
  const quote = typeof body.quote === "string" ? body.quote.trim() : "";
  if (quote.length < 20 || quote.length > 400) {
    throw fail(400, "Quote must be between 20 and 400 characters");
  }
  if (body.consent !== true) throw fail(400, "Consent must be true");
  return { quote, consent: true };
}

const found = (row) => {
  if (!row) throw fail(404, "Testimonial not found");
  return row;
};

const ensureEligible = async (userId) => {
  if (!(await repo.isEligible(userId))) {
    throw fail(403, "An accepted application or completed hire is required to share a testimonial");
  }
};

exports.checkEligibility = async (userId) => ({ eligible: await repo.isEligible(userId) });

exports.create = async (user, body) => {
  await ensureEligible(user.id);
  try {
    return await repo.create({
      userId: user.id,
      role: user.role,
      ...clean(body),
    });
  } catch (err) {
    if (err.code === "23505") throw fail(409, "You already have a testimonial");
    throw err;
  }
};

exports.getMine = (userId) => repo.findByUserId(userId);

exports.updateMine = async (user, body) =>
  found(await repo.updateByUserId(user.id, { role: user.role, ...clean(body) }));

exports.withdraw = async (userId) => {
  if (!(await repo.removeByUserId(userId))) throw fail(404, "Testimonial not found");
};

exports.listApproved = () => repo.findApproved();

exports.listAdmin = (status) => {
  if (status !== undefined && !["pending", "approved", "rejected"].includes(status)) {
    throw fail(400, "status must be pending, approved, or rejected");
  }
  return repo.findAll(status);
};

exports.review = async (id, status) => {
  if (!["approved", "rejected"].includes(status)) {
    throw fail(400, "status must be approved or rejected");
  }
  return found(await repo.setStatus(id, status));
};

exports.remove = async (id) => {
  if (!(await repo.removeById(id))) throw fail(404, "Testimonial not found");
};
