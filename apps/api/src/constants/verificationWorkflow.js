const VERIFICATION_STATUSES = Object.freeze([
  "unverified",
  "submitted",
  "in_review",
  "approved",
  "rejected",
  "needs_more_info",
  "expired",
]);

const SLA_HOURS = 24;
const CLAIM_LOCK_MINUTES = 15;
const EXPIRING_SOON_DAYS = 30;
const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

const ALLOWED_TRANSITIONS = Object.freeze({
  unverified: Object.freeze(["submitted"]),
  submitted: Object.freeze(["in_review", "submitted"]),
  in_review: Object.freeze([
    "approved",
    "rejected",
    "needs_more_info",
    "submitted",
  ]),
  approved: Object.freeze(["expired", "submitted"]),
  rejected: Object.freeze(["submitted"]),
  needs_more_info: Object.freeze(["submitted"]),
  expired: Object.freeze(["submitted"]),
});

const ACTION_TO_TARGET_STATUS = Object.freeze({
  claim: "in_review",
  release: "submitted",
  approve: "approved",
  reject: "rejected",
  request_more_info: "needs_more_info",
  expire: "expired",
  resubmit: "submitted",
});

const REJECTION_REASON_CODES = Object.freeze({
  BLURRY_OR_UNREADABLE: {
    code: "BLURRY_OR_UNREADABLE",
    label: "Blurry or unreadable scan",
    message:
      "The uploaded document is blurry, cropped, or difficult to read. Please upload a clear, full-page scan or photo.",
  },
  EXPIRED_LICENSE: {
    code: "EXPIRED_LICENSE",
    label: "License is expired",
    message:
      "The submitted practicing or operating license has passed its expiration date. Please upload a valid renewed license.",
  },
  NAME_MISMATCH: {
    code: "NAME_MISMATCH",
    label: "Name does not match profile",
    message:
      "The name shown on your credential document does not match your TenaWork profile name.",
  },
  LICENSE_NUMBER_MISMATCH: {
    code: "LICENSE_NUMBER_MISMATCH",
    label: "License number mismatch",
    message:
      "The license number entered in your submission does not match the number visible on the uploaded document.",
  },
  MISSING_STAMP_OR_SIGNATURE: {
    code: "MISSING_STAMP_OR_SIGNATURE",
    label: "Missing authority stamp or signature",
    message:
      "The uploaded document is missing an official EFDA or Regional Health Bureau stamp, seal, or authorized signature.",
  },
  WRONG_DOCUMENT_TYPE: {
    code: "WRONG_DOCUMENT_TYPE",
    label: "Wrong document uploaded",
    message:
      "The uploaded file does not match the requested practicing or facility operating license document.",
  },
  INCOMPLETE_DEGREE: {
    code: "INCOMPLETE_DEGREE",
    label: "Degree or qualification incomplete",
    message:
      "Your supporting clinical degree or qualification document is incomplete or missing required pages.",
  },
  OTHER: {
    code: "OTHER",
    label: "Other compliance issue",
    message:
      "Your verification submission needs attention based on reviewer compliance notes.",
  },
});

function normalizeVerificationStatus(rawStatus) {
  const s = String(rawStatus || "unverified").trim().toLowerCase();
  if (s === "pending") return "submitted";
  if (s === "verified") return "approved";
  return VERIFICATION_STATUSES.includes(s) ? s : "unverified";
}

function canTransitionStatus(currentStatus, nextStatus) {
  const from = normalizeVerificationStatus(currentStatus);
  const to = normalizeVerificationStatus(nextStatus);
  return Boolean(ALLOWED_TRANSITIONS[from]?.includes(to));
}

function isClaimActive(row, now = new Date()) {
  if (!row?.claimed_by_admin_id || !row?.claim_expires_at) return false;
  const expiresMs = new Date(row.claim_expires_at).getTime();
  return !Number.isNaN(expiresMs) && expiresMs > now.getTime();
}

function computeSlaInfo(submittedAt, status, now = new Date()) {
  const normalized = normalizeVerificationStatus(status);
  const isOpen = normalized === "submitted" || normalized === "in_review";
  if (!submittedAt) {
    return {
      slaAgeHours: 0,
      slaRemainingHours: SLA_HOURS,
      slaBreached: false,
      slaThresholdHours: SLA_HOURS,
    };
  }
  const submittedMs = new Date(submittedAt).getTime();
  if (Number.isNaN(submittedMs)) {
    return {
      slaAgeHours: 0,
      slaRemainingHours: SLA_HOURS,
      slaBreached: false,
      slaThresholdHours: SLA_HOURS,
    };
  }
  const ageHours = Math.max(0, (now.getTime() - submittedMs) / (1000 * 60 * 60));
  const remaining = SLA_HOURS - ageHours;
  return {
    slaAgeHours: Number(ageHours.toFixed(1)),
    slaRemainingHours: Number(remaining.toFixed(1)),
    slaBreached: isOpen && ageHours > SLA_HOURS,
    slaThresholdHours: SLA_HOURS,
  };
}

function computeExpiryInfo(licenseExpiryDate, now = new Date()) {
  if (!licenseExpiryDate) {
    return {
      daysUntilExpiry: null,
      isExpired: false,
      isExpiringSoon: false,
    };
  }
  const parsed = new Date(licenseExpiryDate);
  if (Number.isNaN(parsed.getTime())) {
    return {
      daysUntilExpiry: null,
      isExpired: false,
      isExpiringSoon: false,
    };
  }
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const expiryUtc = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
  );
  const diffDays = Math.ceil((expiryUtc - todayUtc) / (1000 * 60 * 60 * 24));
  return {
    daysUntilExpiry: diffDays,
    isExpired: diffDays < 0,
    isExpiringSoon: diffDays >= 0 && diffDays <= EXPIRING_SOON_DAYS,
  };
}

function buildClinicianFeedbackMessage({ action, reasonCode, notes }) {
  const trimmedNotes = typeof notes === "string" ? notes.trim() : "";
  const template = reasonCode ? REJECTION_REASON_CODES[reasonCode] : null;
  if (action === "approve") {
    return trimmedNotes || null;
  }
  if (template && trimmedNotes) {
    return `${template.message} Reviewer note: ${trimmedNotes}`;
  }
  if (template) {
    return template.message;
  }
  return trimmedNotes || null;
}

module.exports = {
  VERIFICATION_STATUSES,
  ALLOWED_TRANSITIONS,
  ACTION_TO_TARGET_STATUS,
  REJECTION_REASON_CODES,
  SLA_HOURS,
  CLAIM_LOCK_MINUTES,
  EXPIRING_SOON_DAYS,
  SIGNED_URL_TTL_SECONDS,
  normalizeVerificationStatus,
  canTransitionStatus,
  isClaimActive,
  computeSlaInfo,
  computeExpiryInfo,
  buildClinicianFeedbackMessage,
};
