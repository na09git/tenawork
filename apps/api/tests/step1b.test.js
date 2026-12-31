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

const User = require("../src/repositories/user.repository");
const Job = require("../src/repositories/job.repository");
const Conversation = require("../src/repositories/conversation.repository");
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

test("conversations map user roles to lowercase sender_role ('employer'/'candidate')", async () => {
  const origUserFind = User.findById;
  const origJobFind = Job.findById;
  const origConvFind = Conversation.findById;
  const origCreateConv = Conversation.createOrUpdateWithInitialMessage;
  const origAddMessage = Conversation.addMessage;

  const recordedRoles = [];

  User.findById = async () => ({ id: "cand-1", role: "EMPLOYEE" });
  Job.findById = async () => ({ id: "job-1", employer_id: "emp-1" });
  Conversation.findById = async () => ({
    id: "conv-1",
    employer_id: "emp-1",
    candidate_id: "cand-1",
  });
  Conversation.createOrUpdateWithInitialMessage = async ({ senderRole }) => {
    recordedRoles.push(senderRole);
    return {
      conversation: { id: "conv-1" },
      message: { id: "msg-1", sender_role: senderRole, body: "Hello" },
    };
  };
  Conversation.addMessage = async ({ senderRole }) => {
    recordedRoles.push(senderRole);
    return {
      id: "msg-2",
      conversation_id: "conv-1",
      sender_id: "cand-1",
      sender_role: senderRole,
      body: "Reply",
    };
  };

  try {
    const startRes = await fetch(`${baseUrl}/conversations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({
        candidateId: "cand-1",
        jobId: "job-1",
        message: "Hello",
      }),
    });
    assert.equal(startRes.status, 201);

    const replyRes = await fetch(`${baseUrl}/conversations/conv-1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}`,
      },
      body: JSON.stringify({ message: "Reply" }),
    });
    assert.equal(replyRes.status, 201);

    assert.deepEqual(recordedRoles, ["employer", "candidate"]);
  } finally {
    User.findById = origUserFind;
    Job.findById = origJobFind;
    Conversation.findById = origConvFind;
    Conversation.createOrUpdateWithInitialMessage = origCreateConv;
    Conversation.addMessage = origAddMessage;
  }
});
