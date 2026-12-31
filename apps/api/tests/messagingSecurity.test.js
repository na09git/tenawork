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

const Conversation = require("../src/repositories/conversation.repository");
const User = require("../src/repositories/user.repository");
const Job = require("../src/repositories/job.repository");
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

test("Messaging security: participant isolation, employer-only start, jobId ownership, and message validation", async () => {
  const origConvFindById = Conversation.findById;
  const origFindMessages = Conversation.findMessagesPaginated;
  const origAddMessage = Conversation.addMessage;
  const origMarkRead = Conversation.markMessagesAsRead;
  const origCreateConv = Conversation.createOrUpdateWithInitialMessage;
  const origFindAllByUser = Conversation.findAllByUser;
  const origUserFind = User.findById;
  const origJobFind = Job.findById;

  Conversation.findById = async (id) => {
    if (id === "conv-1") {
      return { id: "conv-1", employer_id: "emp-1", candidate_id: "cand-1" };
    }
    return null;
  };
  Conversation.findMessagesPaginated = async () => ({ rows: [], total: 0 });
  Conversation.addMessage = async ({ body, senderRole }) => ({
    id: "msg-1",
    conversation_id: "conv-1",
    sender_id: "cand-1",
    sender_role: senderRole,
    body,
    read_at: null,
    created_at: new Date().toISOString(),
  });
  Conversation.markMessagesAsRead = async () => {};
  Conversation.createOrUpdateWithInitialMessage = async ({
    employerId,
    candidateId,
    jobId,
    senderRole,
    body,
  }) => ({
    conversation: {
      id: "conv-new",
      employer_id: employerId,
      candidate_id: candidateId,
      job_id: jobId || null,
    },
    message: {
      id: "msg-init",
      sender_role: senderRole,
      body,
    },
  });
  User.findById = async (id) =>
    id === "cand-1" ? { id: "cand-1", role: "EMPLOYEE" } : null;
  Job.findById = async (id) => {
    if (id === "job-owned") return { id: "job-owned", employer_id: "emp-1" };
    if (id === "job-other") return { id: "job-other", employer_id: "emp-2" };
    return null;
  };
  Conversation.findAllByUser = async (_uid, role) => [
    {
      id: "conv-1",
      job_id: "job-owned",
      employer_id: "emp-1",
      candidate_id: "cand-1",
      other_id: role === "EMPLOYEE" ? "emp-1" : "cand-1",
      other_full_name: role === "EMPLOYEE" ? "Birhan Medical Center" : "Selam Tesfaye",
      other_role: role === "EMPLOYEE" ? "EMPLOYER" : "EMPLOYEE",
      other_email: "secret@private.et",
      candidate_has_applied: false,
      job_title: "ICU Nurse",
      last_message_body: "Hi",
      last_message_role: "employer",
      unread_count: "0",
    },
  ];

  try {
    // 1. Only participants can read, reply, or mark read
    const outsiderToken = makeToken("cand-outsider", "EMPLOYEE");
    assert.equal(
      (
        await fetch(`${baseUrl}/conversations/conv-1/messages`, {
          headers: { Authorization: `Bearer ${outsiderToken}` },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/conversations/conv-1/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${outsiderToken}`,
          },
          body: JSON.stringify({ message: "Sneaky reply" }),
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/conversations/conv-1/read`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${outsiderToken}` },
        })
      ).status,
      403,
    );

    // 2. Only EMPLOYER can start conversations
    const empStart = await fetch(`${baseUrl}/conversations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}`,
      },
      body: JSON.stringify({ candidateId: "cand-1", message: "Hi" }),
    });
    assert.equal(empStart.status, 403);

    // 3. jobId must belong to the starting employer
    const otherJobStart = await fetch(`${baseUrl}/conversations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${makeToken("emp-1", "EMPLOYER")}`,
      },
      body: JSON.stringify({
        candidateId: "cand-1",
        jobId: "job-other",
        message: "Hi",
      }),
    });
    assert.equal(otherJobStart.status, 403);

    // 4. Empty/whitespace and > 2000 char messages rejected on both start & reply
    const empToken = makeToken("emp-1", "EMPLOYER");
    for (const badMsg of ["   ", "", "x".repeat(2001)]) {
      const startBad = await fetch(`${baseUrl}/conversations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${empToken}`,
        },
        body: JSON.stringify({
          candidateId: "cand-1",
          jobId: "job-owned",
          message: badMsg,
        }),
      });
      assert.equal(startBad.status, 400);

      const replyBad = await fetch(`${baseUrl}/conversations/conv-1/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${empToken}`,
        },
        body: JSON.stringify({ message: badMsg }),
      });
      assert.equal(replyBad.status, 400);
    }

    // 5. Neither employee nor employer receives unauthorized email in GET /conversations
    const empList = await (
      await fetch(`${baseUrl}/conversations`, {
        headers: { Authorization: `Bearer ${empToken}` },
      })
    ).json();
    assert.equal("email" in empList.data[0].otherParticipant, false);

    const proList = await (
      await fetch(`${baseUrl}/conversations`, {
        headers: { Authorization: `Bearer ${makeToken("cand-1", "EMPLOYEE")}` },
      })
    ).json();
    assert.equal("email" in proList.data[0].otherParticipant, false);
    assert.equal(proList.data[0].otherParticipant.displayName, "Birhan Medical Center");
  } finally {
    Conversation.findById = origConvFindById;
    Conversation.findMessagesPaginated = origFindMessages;
    Conversation.addMessage = origAddMessage;
    Conversation.markMessagesAsRead = origMarkRead;
    Conversation.createOrUpdateWithInitialMessage = origCreateConv;
    Conversation.findAllByUser = origFindAllByUser;
    User.findById = origUserFind;
    Job.findById = origJobFind;
  }
});
