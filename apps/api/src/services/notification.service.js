const Notification = require("../repositories/notification.repository");

function buildVerificationAlertCopy({ role, status, message, licenseExpiryDate }) {
  const link = role === "EMPLOYER" ? "/employer/verification" : "/pro/verification";

  switch (status) {
    case "in_review":
      return {
        type: "verification_in_review",
        title: "Credential review started",
        message:
          "A TenaWork compliance officer is actively inspecting your submitted credentials.",
        link,
      };
    case "approved":
      return {
        type: "verification_approved",
        title: "Credentials verified",
        message:
          role === "EMPLOYER"
            ? "Your facility has been verified. Your Verified Facility badge is now live across job postings."
            : "Your healthcare license is verified. Your Verified Professional badge is now visible to employers.",
        link,
      };
    case "rejected":
      return {
        type: "verification_rejected",
        title: "Credential verification rejected",
        message:
          message ||
          "Your submitted credentials could not be verified. Please review the reason and re-upload.",
        link,
      };
    case "needs_more_info":
      return {
        type: "verification_needs_more_info",
        title: "More verification information requested",
        message:
          message ||
          "Our credentialing reviewer requested clearer or additional documentation.",
        link,
      };
    case "expiring_soon":
      return {
        type: "verification_expiring_soon",
        title: "Practicing license expiring soon",
        message: `Your verified license expires on ${licenseExpiryDate}. Please upload your renewed credential to avoid interruption.`,
        link,
      };
    case "expired":
      return {
        type: "verification_expired",
        title: "Verified credential has expired",
        message:
          "Your practicing license has passed its expiration date. Please upload a renewed license to restore your Verified badge.",
        link,
      };
    default:
      return {
        type: "verification_update",
        title: "Verification status updated",
        message: message || `Your verification status is now ${status}.`,
        link,
      };
  }
}

async function notifyVerificationStatusChange({
  userId,
  role,
  status,
  reasonCode = null,
  message = null,
  licenseExpiryDate = null,
  dbClient = null,
}) {
  if (!userId) return null;

  const copy = buildVerificationAlertCopy({
    role,
    status,
    message,
    licenseExpiryDate,
  });

  const record = await Notification.createNotification(
    {
      userId,
      type: copy.type,
      title: copy.title,
      message: copy.message,
      link: copy.link,
      metadata: {
        role,
        status,
        reasonCode: reasonCode || null,
        licenseExpiryDate: licenseExpiryDate || null,
      },
    },
    dbClient,
  );

  if (process.env.NODE_ENV === "development") {
    console.info(
      `[DEV NOTIFICATION] user=${userId} type=${copy.type} title="${copy.title}"`,
    );
  }

  return record;
}

async function notifyAccountSuspensionChange({
  userId,
  isSuspended,
  dbClient = null,
}) {
  if (!userId) return null;

  const type = isSuspended ? "account_suspended" : "account_reactivated";
  const title = isSuspended
    ? "Your TenaWork account has been suspended"
    : "Your TenaWork account has been reactivated";
  const message = isSuspended
    ? "Your account access has been temporarily suspended. Please contact TenaWork support for assistance."
    : "Your TenaWork account is active again and you can sign in normally.";

  const record = await Notification.createNotification(
    {
      userId,
      type,
      title,
      message,
      link: null,
      metadata: { isSuspended: Boolean(isSuspended) },
    },
    dbClient,
  );

  if (process.env.NODE_ENV === "development") {
    console.info(`[DEV NOTIFICATION] user=${userId} type=${type}`);
  }

  return record;
}

module.exports = {
  buildVerificationAlertCopy,
  notifyVerificationStatusChange,
  notifyAccountSuspensionChange,
};
