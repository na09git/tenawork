const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "announcement-test-secret";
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
const Announcement = require("../src/repositories/announcement.repository");
const app = require("../src/app");

const accountById = {
  employee: { id: "employee", role: "EMPLOYEE", is_suspended: false },
  employer: { id: "employer", role: "EMPLOYER", is_suspended: false },
  admin: {
    id: "admin",
    role: "ADMIN",
    admin_role: "super_admin",
    is_suspended: false,
  },
  aiAdmin: {
    id: "aiAdmin",
    role: "ADMIN",
    admin_role: "ai_governance",
    is_suspended: false,
  },
};

let rows;
let server;
let baseUrl;

const tokenFor = (id, role) =>
  jwt.sign({ id, email: `${id}@test.example`, role }, process.env.JWT_SECRET);

const headersFor = (id, role) => ({
  Authorization: `Bearer ${tokenFor(id, role)}`,
  "Content-Type": "application/json",
});

test.before(async () => {
  User.findAuthStatusById = async (id) => accountById[id] || null;
  User.findAdminAuthById = async (id) => accountById[id] || null;

  Announcement.findAll = async () => [...rows];
  Announcement.countAll = async () => rows.length;
  Announcement.create = async (payload) => {
    const item = { id: 1, ...payload, created_at: new Date().toISOString() };
    rows.unshift(item);
    return item;
  };
  Announcement.update = async (id, payload) => {
    const index = rows.findIndex((item) => item.id === Number(id));
    if (index < 0) return null;
    rows[index] = { ...rows[index], ...payload };
    return rows[index];
  };
  Announcement.remove = async (id) => {
    const index = rows.findIndex((item) => item.id === Number(id));
    if (index < 0) return null;
    return rows.splice(index, 1)[0];
  };

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/announcement`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test.beforeEach(() => {
  rows = [{ id: 1, title: "Welcome", message: "Hello", created_at: new Date().toISOString() }];
});

test("employee and employer can read announcements but cannot mutate them", async () => {
  for (const [id, role] of [["employee", "EMPLOYEE"], ["employer", "EMPLOYER"]]) {
    const list = await fetch(baseUrl, { headers: headersFor(id, role) });
    assert.equal(list.status, 200, `${role} should be able to read announcements`);

    for (const [method, url] of [
      ["POST", baseUrl],
      ["PUT", `${baseUrl}/1`],
      ["DELETE", `${baseUrl}/1`],
    ]) {
      const response = await fetch(url, {
        method,
        headers: headersFor(id, role),
        body: method === "DELETE" ? undefined : JSON.stringify({ title: "Update", message: "Text" }),
      });
      assert.equal(response.status, 403, `${role} should not be able to ${method} announcements`);
    }
  }
});

test("announcement reads require an authenticated user", async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 401);
});

test("super_admin can create, edit, and delete announcements", async () => {
  const headers = headersFor("admin", "ADMIN");
  const create = await fetch(baseUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({ title: "Update", message: "New text" }),
  });
  assert.equal(create.status, 201);

  const update = await fetch(`${baseUrl}/1`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ title: "Edited", message: "Edited text" }),
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).title, "Edited");

  const remove = await fetch(`${baseUrl}/1`, { method: "DELETE", headers });
  assert.equal(remove.status, 204);
});

test("other admin sub-roles cannot manage announcements", async () => {
  for (const [method, url] of [
    ["POST", baseUrl],
    ["PUT", `${baseUrl}/1`],
    ["DELETE", `${baseUrl}/1`],
  ]) {
    const response = await fetch(url, {
      method,
      headers: headersFor("aiAdmin", "ADMIN"),
      body: method === "DELETE" ? undefined : JSON.stringify({ title: "Update", message: "Text" }),
    });
    assert.equal(response.status, 403, `ai_governance should not be able to ${method} announcements`);
  }
});
