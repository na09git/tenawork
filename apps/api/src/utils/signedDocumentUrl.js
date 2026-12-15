const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { VERIFICATION_UPLOAD_DIR } = require("../middleware/uploadVerification");
const { SIGNED_URL_TTL_SECONDS } = require("../constants/verificationWorkflow");

const MIME_BY_EXT = Object.freeze({
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
});

function getSigningSecret() {
  return (
    process.env.DOCUMENT_SIGNING_SECRET ||
    process.env.JWT_SECRET ||
    "tenawork-dev-document-signing-secret"
  );
}

function resolveLocalVerificationFile(storedUrl) {
  if (!storedUrl || typeof storedUrl !== "string") return null;
  const cleaned = storedUrl.split("?")[0].trim();
  const baseName = path.basename(cleaned);
  if (!baseName || baseName === "." || baseName === "..") return null;

  const fullPath = path.resolve(VERIFICATION_UPLOAD_DIR, baseName);
  const uploadRoot = path.resolve(VERIFICATION_UPLOAD_DIR);
  if (
    fullPath !== uploadRoot &&
    !fullPath.startsWith(`${uploadRoot}${path.sep}`)
  ) {
    return null;
  }
  return { filename: baseName, fullPath };
}

function signPayload({ role, profileId, docType, filename, expires }) {
  const data = `${String(role).toUpperCase()}:${String(profileId)}:${String(
    docType,
  ).toLowerCase()}:${String(filename)}:${String(expires)}`;
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("hex");
}

function createSignedDocumentUrl({
  role,
  profileId,
  docType,
  storedUrl,
  ttlSeconds = SIGNED_URL_TTL_SECONDS,
}) {
  const resolved = resolveLocalVerificationFile(storedUrl);
  if (!resolved) return null;

  const expires = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = signPayload({
    role,
    profileId,
    docType,
    filename: resolved.filename,
    expires,
  });

  const params = new URLSearchParams({
    expires: String(expires),
    sig,
  });

  const ext = path.extname(resolved.filename).toLowerCase();
  return {
    url: `/api/v1/verifications/documents/${encodeURIComponent(
      String(role).toUpperCase(),
    )}/${encodeURIComponent(String(profileId))}/${encodeURIComponent(
      String(docType).toLowerCase(),
    )}?${params.toString()}`,
    expiresAt: new Date(expires * 1000).toISOString(),
    ttlSeconds,
    filename: resolved.filename,
    contentType: MIME_BY_EXT[ext] || "application/octet-stream",
  };
}

function verifySignedDocumentRequest({
  role,
  profileId,
  docType,
  storedUrl,
  expires,
  sig,
}) {
  const resolved = resolveLocalVerificationFile(storedUrl);
  if (!resolved) return { valid: false, reason: "missing_file" };

  const expNum = Number(expires);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return { valid: false, reason: "expired" };
  }

  if (!sig || typeof sig !== "string") {
    return { valid: false, reason: "missing_signature" };
  }

  const expected = signPayload({
    role,
    profileId,
    docType,
    filename: resolved.filename,
    expires: expNum,
  });

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return { valid: false, reason: "invalid_signature" };
  }

  if (!fs.existsSync(resolved.fullPath)) {
    return { valid: false, reason: "file_not_found" };
  }

  const ext = path.extname(resolved.filename).toLowerCase();
  return {
    valid: true,
    fullPath: resolved.fullPath,
    filename: resolved.filename,
    contentType: MIME_BY_EXT[ext] || "application/octet-stream",
  };
}

module.exports = {
  resolveLocalVerificationFile,
  createSignedDocumentUrl,
  verifySignedDocumentRequest,
};
