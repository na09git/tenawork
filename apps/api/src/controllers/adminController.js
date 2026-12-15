const Verification = require("../repositories/verification.repository");
const ApiError = require("../utils/apiError");
const catchAsync = require("../utils/catchAsync");

const VALID_ROLES = new Set(["ALL", "EMPLOYEE", "EMPLOYER"]);
const VALID_STATUSES = new Set([
  "all",
  "unverified",
  "pending",
  "verified",
  "rejected",
]);

const listVerifications = catchAsync(async (req, res, next) => {
  const status = String(req.query?.status || "pending").toLowerCase();
  const role = String(req.query?.role || "ALL").toUpperCase();

  if (!VALID_STATUSES.has(status)) {
    return next(
      new ApiError(
        "status must be one of: all, unverified, pending, verified, rejected",
        400,
      ),
    );
  }
  if (!VALID_ROLES.has(role)) {
    return next(
      new ApiError("role must be one of: ALL, EMPLOYEE, EMPLOYER", 400),
    );
  }

  const items = await Verification.listForAdmin({ status, role });

  res.status(200).json({
    success: true,
    length: items.length,
    data: items,
  });
});

const reviewVerification = catchAsync(async (req, res, next) => {
  const normalizedRole = String(req.params.role || "").toUpperCase();
  const { profileId } = req.params;
  const { action, notes } = req.body || {};

  if (!["EMPLOYEE", "EMPLOYER"].includes(normalizedRole)) {
    return next(
      new ApiError("role parameter must be EMPLOYEE or EMPLOYER", 400),
    );
  }

  const normalizedAction = String(action || "").toLowerCase();
  if (!["approve", "reject"].includes(normalizedAction)) {
    return next(
      new ApiError("action must be either 'approve' or 'reject'", 400),
    );
  }

  const trimmedNotes =
    typeof notes === "string" ? notes.trim() : "";

  if (normalizedAction === "reject" && !trimmedNotes) {
    return next(
      new ApiError("Please provide rejection notes explaining why", 400),
    );
  }
  if (trimmedNotes.length > 1000) {
    return next(
      new ApiError("Verification notes must be 1000 characters or fewer", 400),
    );
  }

  const updated = await Verification.reviewProfileVerification({
    role: normalizedRole,
    profileId,
    action: normalizedAction,
    notes: trimmedNotes,
  });

  if (!updated) {
    return next(new ApiError("Verification profile not found", 404));
  }

  res.status(200).json({
    success: true,
    message:
      normalizedAction === "approve"
        ? "Verification approved"
        : "Verification rejected",
    data: updated,
  });
});

module.exports = {
  listVerifications,
  reviewVerification,
};
