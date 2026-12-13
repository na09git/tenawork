import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAuthRedirectPath,
  getSafeInternalPath,
} from "../src/utils/safeRedirect.js";

test("getSafeInternalPath accepts valid internal paths with query/hash", () => {
  assert.equal(getSafeInternalPath("/jobs", "/"), "/jobs");
  assert.equal(
    getSafeInternalPath("/jobs/123?city=Addis+Ababa#top", "/"),
    "/jobs/123?city=Addis+Ababa#top",
  );
  assert.equal(getSafeInternalPath("/pro/dashboard", "/"), "/pro/dashboard");
});

test("getSafeInternalPath rejects external URLs, protocol-relative, backslashes, and encoded variants", () => {
  const unsafe = [
    "https://evil.com",
    "http://evil.com/jobs",
    "//evil.com",
    "///evil.com",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "/\\evil.com",
    "\\\\evil.com",
    "/%2fevil.com",
    "%2f%2fevil.com",
    "/%5cevil.com",
    "%252f%252fevil.com",
    "/%255cevil.com",
    "jobs/123",
    "",
    null,
    undefined,
    "/jobs\nLocation: https://evil.com",
  ];

  for (const input of unsafe) {
    assert.equal(
      getSafeInternalPath(input, "/fallback"),
      "/fallback",
      `Expected ${String(input)} to be rejected`,
    );
  }
});

test("getSafeInternalPath rejects /login and /register to prevent auth loops", () => {
  assert.equal(getSafeInternalPath("/login", "/pro/dashboard"), "/pro/dashboard");
  assert.equal(getSafeInternalPath("/login?next=/jobs", "/"), "/");
  assert.equal(getSafeInternalPath("/register?role=EMPLOYEE", "/"), "/");
  assert.equal(getSafeInternalPath("/%6cogin", "/"), "/");
});

test("buildAuthRedirectPath routes visitors to register and returning users to login", () => {
  assert.equal(
    buildAuthRedirectPath({ hasSignedIn: false, returnTo: "/jobs/42" }),
    "/register?role=EMPLOYEE&next=%2Fjobs%2F42",
  );
  assert.equal(
    buildAuthRedirectPath({ hasSignedIn: true, returnTo: "/jobs/42" }),
    "/login?next=%2Fjobs%2F42",
  );
  assert.equal(
    buildAuthRedirectPath({ hasSignedIn: true, returnTo: "//evil.com" }),
    "/login",
  );
});
