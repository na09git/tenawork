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

const Job = require("../src/repositories/job.repository");
const SavedJob = require("../src/repositories/savedJob.repository");
const User = require("../src/repositories/user.repository");
const app = require("../src/app");
User.findAuthStatusById = async (id) => ({ id, is_suspended: false });

const makeToken = (id, role) =>
  jwt.sign({ id, email: `${id}@test.et`, role }, process.env.JWT_SECRET);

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

test("saved-jobs endpoints require EMPLOYEE role and ignore any body userId", async () => {
  const origFindActive = Job.findActiveById;
  const origSave = SavedJob.save;
  const origFind = SavedJob.findByProfessionalId;
  const origRemove = SavedJob.remove;

  const jobUuid = "11111111-1111-4111-8111-111111111111";
  let savedUserArg = null;
  let listUserArg = null;
  let removeUserArg = null;

  Job.findActiveById = async (id) =>
    id === jobUuid ? { id: jobUuid, is_active: true } : null;
  SavedJob.save = async (userId, jobId) => {
    savedUserArg = userId;
    return {
      created: true,
      savedJob: { id: jobId, title: "ICU Nurse", is_active: true },
    };
  };
  SavedJob.findByProfessionalId = async (userId) => {
    listUserArg = userId;
    return [{ id: jobUuid, title: "ICU Nurse", is_active: true }];
  };
  SavedJob.remove = async (userId) => {
    removeUserArg = userId;
    return true;
  };

  try {
    // Employer gets 403
    const empRes = await fetch(`${baseUrl}/saved-jobs`, {
      headers: { Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}` },
    });
    assert.equal(empRes.status, 403);

    // Employee POST with spoofed userId in body uses req.user.id
    const postRes = await fetch(`${baseUrl}/saved-jobs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("pro-real", "EMPLOYEE")}`,
      },
      body: JSON.stringify({ jobId: jobUuid, userId: "victim-user" }),
    });
    assert.equal(postRes.status, 201);
    assert.equal(savedUserArg, "pro-real");

    // GET uses req.user.id
    const getRes = await fetch(`${baseUrl}/saved-jobs`, {
      headers: { Authorization: `Bearer ${makeToken("pro-real", "EMPLOYEE")}` },
    });
    assert.equal(getRes.status, 200);
    assert.equal(listUserArg, "pro-real");

    // DELETE uses req.user.id
    const delRes = await fetch(`${baseUrl}/saved-jobs/${jobUuid}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${makeToken("pro-real", "EMPLOYEE")}` },
    });
    assert.equal(delRes.status, 200);
    assert.equal(removeUserArg, "pro-real");
  } finally {
    Job.findActiveById = origFindActive;
    SavedJob.save = origSave;
    SavedJob.findByProfessionalId = origFind;
    SavedJob.remove = origRemove;
  }
});
