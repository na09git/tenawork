const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const ApiError = require("../utils/apiError");

const VERIFICATION_UPLOAD_DIR = path.resolve(
  __dirname,
  "../../uploads/verifications",
);
fs.mkdirSync(VERIFICATION_UPLOAD_DIR, { recursive: true });

const ALLOWED_DOCUMENT_TYPES = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const MAX_VERIFICATION_FILE_BYTES = 5 * 1024 * 1024; // 5MB

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(VERIFICATION_UPLOAD_DIR, { recursive: true });
    cb(null, VERIFICATION_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = ALLOWED_DOCUMENT_TYPES[file.mimetype] || "bin";
    const roleTag = String(req.user?.role || "user").toLowerCase();
    const userId = String(req.user?.id || "anon").replace(/[^a-zA-Z0-9-]/g, "");
    const unique = crypto.randomUUID();
    cb(null, `${roleTag}-${userId}-${file.fieldname}-${unique}.${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (ALLOWED_DOCUMENT_TYPES[file.mimetype]) {
    cb(null, true);
  } else {
    cb(
      new ApiError(
        "Only PDF, JPEG, PNG, or WebP files are allowed for verification documents",
        400,
      ),
      false,
    );
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VERIFICATION_FILE_BYTES,
    files: 2,
  },
});

const uploadVerificationDocuments = upload.fields([
  { name: "license_document", maxCount: 1 },
  { name: "degree_document", maxCount: 1 },
]);

const toPublicVerificationUrl = (file) => {
  if (!file?.filename) return null;
  return `/uploads/verifications/${file.filename}`;
};

const cleanupUploadedFiles = (files = {}) => {
  if (!files || typeof files !== "object") return;
  for (const list of Object.values(files)) {
    if (!Array.isArray(list)) continue;
    for (const file of list) {
      if (file?.path) {
        fs.unlink(file.path, () => {});
      }
    }
  }
};

module.exports = {
  VERIFICATION_UPLOAD_DIR,
  MAX_VERIFICATION_FILE_BYTES,
  uploadVerificationDocuments,
  toPublicVerificationUrl,
  cleanupUploadedFiles,
};
