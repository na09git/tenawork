const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";
process.env.NODE_ENV = "test";

const dbPath = require.resolve("../src/config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async () => ({ rows: [] }),
    pool: {
      connect: async () => ({
        query: async () => ({ rows: [] }),
        release: () => {},
      }),
    },
  },
};

const Search = require("../src/repositories/search.repository");
const User = require("../src/repositories/user.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const makeToken = (id, role) =>
  jwt.sign({ id, email: `${id}@tenawork.test`, role }, process.env.JWT_SECRET);

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("GET /search enforces auth, short-query guard, and role/user scoping", async () => {
  const origSearch = Search.searchByRole;
  const receivedCalls = [];

  Search.searchByRole = async (args) => {
    receivedCalls.push(args);
    if (String(args.q || "").trim().length < 2) {
      return { query: String(args.q || "").trim(), groups: [] };
    }
    return {
      query: args.q,
      groups: [
        {
          key: "jobs",
          label: "Jobs",
          items: [
            {
              id: "j1",
              type: "job",
              title: "ICU Nurse",
              subtitle: "Addis Ababa",
              href: args.role === "EMPLOYER" ? "/employer/jobs/j1/edit" : "/jobs/j1",
            },
          ],
        },
      ],
    };
  };

  try {
    const unauth = await fetch(`${baseUrl}/search?q=nurse`);
    assert.equal(unauth.status, 401);

    const empToken = makeToken("emp-1", "EMPLOYEE");
    const orgToken = makeToken("org-1", "EMPLOYER");

    const shortRes = await fetch(`${baseUrl}/search?q=a`, {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert.equal(shortRes.status, 200);
    assert.deepEqual((await shortRes.json()).data.groups, []);

    const orgRes = await fetch(`${baseUrl}/search?q=ICU`, {
      headers: { Authorization: `Bearer ${orgToken}` },
    });
    assert.equal(orgRes.status, 200);
    const orgBody = await orgRes.json();
    assert.equal(orgBody.data.groups[0].items[0].href, "/employer/jobs/j1/edit");
    assert.equal(receivedCalls[1].userId, "org-1");
    assert.equal(receivedCalls[1].role, "EMPLOYER");
  } finally {
    Search.searchByRole = origSearch;
  }
});
