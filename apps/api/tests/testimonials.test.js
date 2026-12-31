const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "testimonial-test-secret";
process.env.NODE_ENV = "test";

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async () => ({ rows: [] }),
    pool: {
      query: async () => ({ rows: [] }),
      connect: async () => ({ query: async () => ({ rows: [] }), release() {} }),
    },
  },
};

const User = require("../src/repositories/user.repository");
const Testimonial = require("../src/repositories/testimonial.repository");
const app = require("../src/app");

const accounts = {
  pro: { id: "11111111-1111-4111-8111-111111111111", role: "EMPLOYEE", is_suspended: false },
  employer: { id: "22222222-2222-4222-8222-222222222222", role: "EMPLOYER", is_suspended: false },
  admin: {
    id: "33333333-3333-4333-8333-333333333333",
    role: "ADMIN",
    admin_role: "super_admin",
    is_suspended: false,
  },
};

let rows;
let applicationStatuses;
let server;
let baseUrl;

const tokenFor = (id, role) => jwt.sign({ id: accounts[id].id, role }, process.env.JWT_SECRET);
const headersFor = (id, role) => ({
  Authorization: `Bearer ${tokenFor(id, role)}`,
  "Content-Type": "application/json",
});

test.before(async () => {
  User.findAuthStatusById = async (id) => Object.values(accounts).find((account) => account.id === id) || null;
  User.findAdminAuthById = async (id) => Object.values(accounts).find((account) => account.id === id) || null;
  Testimonial.isEligible = async (userId) =>
    (applicationStatuses.get(userId) || []).some((status) => ["ACCEPTED", "HIRED"].includes(status));
  Testimonial.create = async (value) => {
    const item = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", ...value, status: "pending" };
    rows.push(item);
    return item;
  };
  Testimonial.findByUserId = async (userId) => rows.find((item) => item.userId === userId) || null;
  Testimonial.updateByUserId = async (userId, value) => {
    const item = rows.find((row) => row.userId === userId);
    if (!item) return null;
    Object.assign(item, value, { status: "pending" });
    return item;
  };
  Testimonial.removeByUserId = async (userId) => {
    const index = rows.findIndex((item) => item.userId === userId);
    if (index < 0) return false;
    rows.splice(index, 1);
    return true;
  };
  Testimonial.findApproved = async () => rows
    .filter((item) => item.status === "approved")
    .map(({ id, name, role, quote }) => ({ id, name, role, quote }));
  Testimonial.findAll = async (status) => rows.filter((item) => !status || item.status === status);
  Testimonial.setStatus = async (id, status) => {
    const item = rows.find((row) => row.id === id);
    if (!item) return null;
    item.status = status;
    return item;
  };
  Testimonial.removeById = async (id) => {
    const index = rows.findIndex((item) => item.id === id);
    if (index < 0) return false;
    rows.splice(index, 1);
    return true;
  };

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/testimonials`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test.beforeEach(() => {
  applicationStatuses = new Map([
    [accounts.pro.id, ["ACCEPTED"]],
    [accounts.employer.id, ["PENDING"]],
  ]);
  rows = [{
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    userId: accounts.pro.id,
    name: "Aster Example",
    role: "EMPLOYEE",
    quote: "A helpful and supportive workplace experience.",
    consent: true,
    status: "approved",
  }];
});

test("eligibility is checked from application state on the server before a user can submit", async () => {
  const eligible = await fetch(`${baseUrl}/eligibility`, { headers: headersFor("pro", "EMPLOYEE") });
  assert.deepEqual(await eligible.json(), { eligible: true });
  const notEligible = await fetch(`${baseUrl}/eligibility`, { headers: headersFor("employer", "EMPLOYER") });
  assert.deepEqual(await notEligible.json(), { eligible: false });

  applicationStatuses.set(accounts.pro.id, ["HIRED"]);
  const hired = await fetch(`${baseUrl}/eligibility`, { headers: headersFor("pro", "EMPLOYEE") });
  assert.deepEqual(await hired.json(), { eligible: true });

  applicationStatuses.set(accounts.pro.id, ["PENDING"]);
  const response = await fetch(baseUrl, {
    method: "POST",
    headers: headersFor("pro", "EMPLOYEE"),
    body: JSON.stringify({ quote: "A valid testimonial with enough characters.", consent: true }),
  });
  assert.equal(response.status, 403);
});

test("public testimonials expose approved quotes without private fields", async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.deepEqual(Object.keys(result[0]).sort(), ["id", "name", "quote", "role"]);
  assert.equal(result[0].name, "Aster Example");
});

test("testimonial writes require authentication and derive identity and role from the token", async () => {
  const unauthorized = await fetch(baseUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ quote: "This is a valid testimonial quote.", consent: true }),
  });
  assert.equal(unauthorized.status, 401);

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: headersFor("pro", "EMPLOYEE"),
    body: JSON.stringify({
      userId: accounts.employer.id,
      role: "ADMIN",
      status: "approved",
      quote: "This is a valid testimonial quote.",
      consent: true,
    }),
  });
  assert.equal(response.status, 201);
  assert.equal(rows.at(-1).userId, accounts.pro.id);
  assert.equal(rows.at(-1).role, "EMPLOYEE");
  assert.equal(rows.at(-1).status, "pending");
});

test("testimonial input rejects short quotes and missing consent", async () => {
  for (const payload of [
    { quote: "Too short", consent: true },
    { quote: "A sufficiently long testimonial quote.", consent: false },
  ]) {
    const response = await fetch(baseUrl, {
      method: "POST",
      headers: headersFor("pro", "EMPLOYEE"),
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, 400);
  }
});

test("users can read and edit only their testimonial, and edits return to pending", async () => {
  const mine = await fetch(`${baseUrl}/me`, { headers: headersFor("pro", "EMPLOYEE") });
  assert.equal(mine.status, 200);
  assert.equal((await mine.json()).status, "approved");

  const update = await fetch(`${baseUrl}/me`, {
    method: "PUT",
    headers: headersFor("pro", "EMPLOYEE"),
    body: JSON.stringify({ quote: "Updated testimonial with enough characters.", consent: true, status: "approved" }),
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).status, "pending");

  const employerMine = await fetch(`${baseUrl}/me`, { headers: headersFor("employer", "EMPLOYER") });
  assert.equal(await employerMine.json(), null);
});

test("admin testimonial routes enforce permissions, filter status, and validate review updates", async () => {
  const denied = await fetch(`${baseUrl}/admin`, { headers: headersFor("pro", "EMPLOYEE") });
  assert.equal(denied.status, 403);

  const list = await fetch(`${baseUrl}/admin?status=invalid`, { headers: headersFor("admin", "ADMIN") });
  assert.equal(list.status, 400);

  const review = await fetch(`${baseUrl}/admin/${rows[0].id}`, {
    method: "PATCH",
    headers: headersFor("admin", "ADMIN"),
    body: JSON.stringify({ status: "approved" }),
  });
  assert.equal(review.status, 200);

  const invalidReview = await fetch(`${baseUrl}/admin/${rows[0].id}`, {
    method: "PATCH",
    headers: headersFor("admin", "ADMIN"),
    body: JSON.stringify({ status: "pending" }),
  });
  assert.equal(invalidReview.status, 400);
});
