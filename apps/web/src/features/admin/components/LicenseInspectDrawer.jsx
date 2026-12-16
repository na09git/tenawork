import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  Unlock,
  X,
  XCircle,
} from "lucide-react";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  getSignedVerificationDocumentUrl,
  resolveVerificationAssetUrl,
} from "@/services/verificationService.js";
import {
  STATUS_BADGES,
  formatSlaDuration,
} from "@/features/admin/components/VerificationTable.jsx";

function computeComplianceFlags(item) {
  if (!item) return [];
  const flags = [];
  if (!item.isEmailVerified) {
    flags.push({
      level: "warn",
      text: "Account email address is not yet verified.",
    });
  }
  if (!item.region) {
    flags.push({ level: "warn", text: "Profile region / city is missing." });
  }
  if (item.role === "EMPLOYEE") {
    if (!item.licenseNumber) {
      flags.push({
        level: "error",
        text: "Practicing license number is missing.",
      });
    }
    if (!item.licenseExpiryDate) {
      flags.push({ level: "error", text: "License expiry date is missing." });
    } else if (item.isExpired) {
      flags.push({
        level: "error",
        text: `Practicing license expired on ${String(item.licenseExpiryDate).slice(0, 10)}.`,
      });
    } else if (item.isExpiringSoon) {
      flags.push({
        level: "warn",
        text: `License expires in ${item.daysUntilExpiry} days.`,
      });
    }
    if (!item.hasDegreeDocument) {
      flags.push({
        level: "info",
        text: "Optional degree certificate was not uploaded.",
      });
    }
  } else if (item.role === "EMPLOYER") {
    if (!item.facilityLicenseNumber) {
      flags.push({
        level: "error",
        text: "Facility license number is missing.",
      });
    }
    if (!item.tinNumber) {
      flags.push({
        level: "error",
        text: "Institution TIN number is missing.",
      });
    }
  }
  if (item.slaBreached) {
    flags.push({
      level: "error",
      text: `24-hour SLA breached (${formatSlaDuration(item.slaAgeHours)} waiting).`,
    });
  }
  return flags;
}

export default function LicenseInspectDrawer({
  item,
  reasonCodes = [],
  canReview = false,
  canViewDocuments = false,
  canForceRelease = false,
  currentAdminId = null,
  actionKey = "",
  onClose,
  onClaim,
  onRelease,
  onReview,
}) {
  const drawerRef = useRef(null);
  const previousFocusRef = useRef(null);
  const reduceMotion = useReducedMotion();

  const [activeDocType, setActiveDocType] = useState("license");
  const [docState, setDocState] = useState({
    loading: false,
    error: "",
    signed: null,
  });
  const [decisionMode, setDecisionMode] = useState(null); // null | "approve" | "reject" | "request_more_info"
  const [selectedReasonCode, setSelectedReasonCode] = useState(
    reasonCodes[0]?.code || "BLURRY_OR_UNREADABLE",
  );
  const [notes, setNotes] = useState("");
  const [decisionError, setDecisionError] = useState("");

  useEffect(() => {
    setActiveDocType("license");
    setDecisionMode(null);
    setNotes("");
    setDecisionError("");
    if (reasonCodes[0]?.code) {
      setSelectedReasonCode(reasonCodes[0].code);
    }
  }, [item?.profileId, item?.role, reasonCodes]);

  const loadSignedDocument = useCallback(
    async (docType) => {
      if (!item) return;
      if (!canViewDocuments) {
        setDocState({
          loading: false,
          error:
            "Your admin role does not have verifications:documents permission.",
          signed: null,
        });
        return;
      }
      const hasDoc =
        docType === "degree" ? item.hasDegreeDocument : item.hasLicenseDocument;
      if (!hasDoc) {
        setDocState({ loading: false, error: "", signed: null });
        return;
      }

      setDocState({ loading: true, error: "", signed: null });
      try {
        const res = await getSignedVerificationDocumentUrl(
          item.role,
          item.profileId,
          docType,
        );
        setDocState({ loading: false, error: "", signed: res });
      } catch (err) {
        setDocState({
          loading: false,
          error:
            getErrorMessage(err) || "Failed to generate signed document URL.",
          signed: null,
        });
      }
    },
    [item, canViewDocuments],
  );

  useEffect(() => {
    if (!item) return;
    loadSignedDocument(activeDocType);
  }, [item, activeDocType, loadSignedDocument]);

  // Focus management & Escape key handling
  useEffect(() => {
    if (!item) return undefined;
    previousFocusRef.current = document.activeElement;

    const timer = setTimeout(() => {
      drawerRef.current?.focus({ preventScroll: true });
    }, 0);

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [item, onClose]);

  const complianceFlags = useMemo(() => computeComplianceFlags(item), [item]);

  if (!item) return null;

  const isInReview = item.verificationStatus === "in_review";
  const claimedByOther =
    Boolean(item.claim) &&
    String(item.claim.adminId) !== String(currentAdminId);
  const claimedByMe =
    Boolean(item.claim) &&
    String(item.claim.adminId) === String(currentAdminId);
  const canDecide =
    canReview && isInReview && (!claimedByOther || canForceRelease);

  const selectedTemplate = reasonCodes.find(
    (r) => r.code === selectedReasonCode,
  );
  const previewMessage =
    decisionMode === "reject" || decisionMode === "request_more_info"
      ? [
          selectedTemplate?.message,
          notes.trim() ? `Reviewer note: ${notes.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" ")
      : "";

  const resolvedDocUrl = docState.signed?.url
    ? resolveVerificationAssetUrl(docState.signed.url)
    : null;
  const isPdfDoc =
    docState.signed?.contentType === "application/pdf" ||
    String(docState.signed?.filename || "")
      .toLowerCase()
      .endsWith(".pdf");

  async function handleSubmitDecision(e) {
    e.preventDefault();
    if (!decisionMode) return;
    setDecisionError("");

    if (
      (decisionMode === "reject" || decisionMode === "request_more_info") &&
      !selectedReasonCode &&
      !notes.trim()
    ) {
      setDecisionError("Select a reason code or enter reviewer notes.");
      return;
    }

    try {
      await onReview(item, {
        action: decisionMode,
        reasonCode: decisionMode === "approve" ? undefined : selectedReasonCode,
        notes: notes.trim(),
      });
      setDecisionMode(null);
      setNotes("");
    } catch (err) {
      setDecisionError(
        getErrorMessage(err) || "Could not submit review decision.",
      );
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.25 }}
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-[#142D4E]/50 backdrop-blur-[2px]"
      />

      {/* Wide inspection drawer */}
      <motion.section
        initial={reduceMotion ? false : { x: "100%" }}
        animate={{ x: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Inspect verification for ${item.name}`}
        tabIndex={-1}
        className="relative z-10 flex h-full w-full max-w-6xl flex-col bg-[#F5F8FC] shadow-2xl focus:outline-none"
      >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EFF7] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-extrabold text-[#142D4E]">
              {item.name}
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                STATUS_BADGES[item.verificationStatus] ||
                STATUS_BADGES.unverified
              }`}
            >
              {item.verificationStatus}
            </span>
            {item.slaBreached && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                SLA Breached ({formatSlaDuration(item.slaAgeHours)})
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspection drawer"
            className="rounded-lg border border-[#E7EFF7] p-2 text-slate-600 transition hover:bg-[#F5F8FC] hover:text-[#142D4E]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Side-by-side workspace */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Left 7 cols: Signed Document Preview */}
          <div className="flex flex-col rounded-xl border border-[#E7EFF7] bg-white p-4 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDocType("license")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    activeDocType === "license"
                      ? "!bg-[#0dbeaf] !text-white"
                      : "border border-[#E7EFF7] text-slate-600 hover:bg-[#F5F8FC]"
                  }`}
                >
                  {item.role === "EMPLOYER"
                    ? "Operating License"
                    : "Practicing License"}
                </button>
                {item.role === "EMPLOYEE" && item.hasDegreeDocument && (
                  <button
                    type="button"
                    onClick={() => setActiveDocType("degree")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      activeDocType === "degree"
                        ? "!bg-[#0dbeaf] !text-white"
                        : "border border-[#E7EFF7] text-slate-600 hover:bg-[#F5F8FC]"
                    }`}
                  >
                    Degree Certificate
                  </button>
                )}
              </div>

              {resolvedDocUrl && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#0F766E]">
                    Signed URL (5m TTL · Audited)
                  </span>
                  <a
                    href={resolvedDocUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E7EFF7] px-2.5 py-1 text-xs font-semibold text-[#142D4E] hover:bg-[#F5F8FC]"
                  >
                    Open tab
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              )}
            </div>

            <div className="flex min-h-[420px] flex-1 items-center justify-center overflow-hidden rounded-lg border border-[#E7EFF7] bg-[#F5F8FC]">
              {docState.loading ? (
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Loader2
                    className="h-4 w-4 animate-spin text-[#18A999]"
                    aria-hidden="true"
                  />
                  Issuing short-lived signed document URL...
                </div>
              ) : docState.error ? (
                <div className="max-w-sm p-6 text-center">
                  <AlertTriangle
                    className="mx-auto h-6 w-6 text-red-600"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-xs font-semibold text-red-700">
                    {docState.error}
                  </p>
                  <button
                    type="button"
                    onClick={() => loadSignedDocument(activeDocType)}
                    className="mt-3 rounded-lg !bg-[#0dbeaf] px-3 py-1.5 text-xs font-bold !text-white"
                  >
                    Retry
                  </button>
                </div>
              ) : !resolvedDocUrl ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  <FileText
                    className="mx-auto h-7 w-7 text-slate-400"
                    aria-hidden="true"
                  />
                  <p className="mt-2 font-semibold">
                    No document uploaded for this slot.
                  </p>
                </div>
              ) : isPdfDoc ? (
                <iframe
                  title={`${item.name} ${activeDocType} document`}
                  src={resolvedDocUrl}
                  className="h-full min-h-[480px] w-full border-0"
                />
              ) : (
                <img
                  src={resolvedDocUrl}
                  alt={`${item.name} ${activeDocType} credential`}
                  className="max-h-[540px] w-auto object-contain p-2"
                />
              )}
            </div>
          </div>

          {/* Right 5 cols: Entered Data, Mismatches, Claim & Decision */}
          <div className="space-y-4 lg:col-span-5">
            {/* Entered Credential Data */}
            <section className="rounded-xl border border-[#E7EFF7] bg-white p-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Entered Profile &amp; Credential Data
              </h3>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                <div>
                  <dt className="text-slate-400">Account Name</dt>
                  <dd className="font-bold text-[#142D4E]">
                    {item.fullName || item.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Email</dt>
                  <dd className="font-medium text-[#142D4E]">
                    {item.email}{" "}
                    <span
                      className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        item.isEmailVerified
                          ? "bg-[#DDF5F0] text-[#0F766E]"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.isEmailVerified ? "Verified" : "Unverified"}
                    </span>
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-400">
                    {item.role === "EMPLOYER"
                      ? "Institution Type"
                      : "License / Profession"}
                  </dt>
                  <dd className="font-bold text-[#142D4E]">
                    {item.licenseType || "Not set"}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-400">Region / City</dt>
                  <dd className="font-bold text-[#142D4E]">
                    {item.region || "Not set"}
                  </dd>
                </div>

                {item.role === "EMPLOYEE" ? (
                  <>
                    <div>
                      <dt className="text-slate-400">License Number</dt>
                      <dd className="font-mono font-bold text-[#142D4E]">
                        {item.licenseNumber || "Missing"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Expiry Date</dt>
                      <dd
                        className={`font-bold ${
                          item.isExpired
                            ? "text-red-700"
                            : item.isExpiringSoon
                              ? "text-amber-700"
                              : "text-[#142D4E]"
                        }`}
                      >
                        {item.licenseExpiryDate
                          ? String(item.licenseExpiryDate).slice(0, 10)
                          : "Missing"}
                      </dd>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <dt className="text-slate-400">Facility License #</dt>
                      <dd className="font-mono font-bold text-[#142D4E]">
                        {item.facilityLicenseNumber || "Missing"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">TIN Number</dt>
                      <dd className="font-mono font-bold text-[#142D4E]">
                        {item.tinNumber || "Missing"}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </section>

            {/* Automated Mismatch & Compliance Highlights */}
            {complianceFlags.length > 0 && (
              <section
                aria-label="Automated credential checks"
                className="rounded-xl border border-[#E7EFF7] bg-white p-4 space-y-2"
              >
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Discrepancy &amp; Compliance Checks
                </h3>
                <ul className="space-y-1.5 text-xs">
                  {complianceFlags.map((flag, idx) => (
                    <li
                      key={idx}
                      className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 font-medium ${
                        flag.level === "error"
                          ? "bg-red-50 text-red-800"
                          : flag.level === "warn"
                            ? "bg-amber-50 text-amber-900"
                            : "bg-slate-50 text-slate-700"
                      }`}
                    >
                      {flag.level === "error" ? (
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <Info
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{flag.text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Claim Lock & State Machine Actions */}
            <section className="rounded-xl border border-[#E7EFF7] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Reviewer Lock &amp; Decision
                </h3>
                {item.claim && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Lock expires{" "}
                    {new Date(item.claim.expiresAt).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>

              {!canReview ? (
                <p className="rounded-lg bg-[#F5F8FC] p-3 text-xs text-slate-600">
                  Read-only inspection mode (missing{" "}
                  <code>verifications:review</code> permission).
                </p>
              ) : item.verificationStatus === "submitted" ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-600">
                    Claim this item to move it to <strong>in_review</strong> and
                    lock it for 15 minutes before deciding.
                  </p>
                  <button
                    type="button"
                    disabled={Boolean(actionKey)}
                    onClick={() => onClaim(item)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg !bg-[#0dbeaf] px-4 py-2.5 text-xs font-bold !text-white transition hover:!bg-[#14d3c3] disabled:opacity-50"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    Claim &amp; Start Review
                  </button>
                </div>
              ) : claimedByOther ? (
                <div className="space-y-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <p className="font-bold">Locked by {item.claim.adminName}</p>
                  <p>
                    Wait until the 15-minute lock expires or ask them to release
                    it.
                  </p>
                  {canForceRelease && (
                    <button
                      type="button"
                      disabled={Boolean(actionKey)}
                      onClick={() =>
                        onRelease(item, "Super admin lock override")
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                      Force release lock
                    </button>
                  )}
                </div>
              ) : isInReview ? (
                <div className="space-y-3">
                  {claimedByMe && (
                    <div className="flex items-center justify-between rounded-lg bg-[#DDF5F0]/70 px-3 py-2 text-xs text-[#0F766E]">
                      <span className="inline-flex items-center gap-1.5 font-bold">
                        <ShieldCheck
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Claimed by you
                      </span>
                      <button
                        type="button"
                        disabled={Boolean(actionKey)}
                        onClick={() =>
                          onRelease(item, "Released back to queue")
                        }
                        className="font-bold underline hover:text-[#142D4E]"
                      >
                        Release lock
                      </button>
                    </div>
                  )}

                  {/* Action picker buttons */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={!canDecide || Boolean(actionKey)}
                      onClick={() => {
                        setDecisionError("");
                        setDecisionMode("approve");
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                        decisionMode === "approve"
                          ? "!bg-[#0dbeaf] !text-white"
                          : "border border-[#18A999]/40 bg-[#DDF5F0]/60 text-[#0F766E] hover:bg-[#DDF5F0]"
                      }`}
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={!canDecide || Boolean(actionKey)}
                      onClick={() => {
                        setDecisionError("");
                        setDecisionMode("request_more_info");
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                        decisionMode === "request_more_info"
                          ? "bg-amber-700 text-white"
                          : "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      <Info className="h-3.5 w-3.5" aria-hidden="true" />
                      More Info
                    </button>
                    <button
                      type="button"
                      disabled={!canDecide || Boolean(actionKey)}
                      onClick={() => {
                        setDecisionError("");
                        setDecisionMode("reject");
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                        decisionMode === "reject"
                          ? "bg-red-700 text-white"
                          : "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </button>
                  </div>

                  {/* Structured decision form */}
                  {decisionMode && (
                    <form
                      onSubmit={handleSubmitDecision}
                      className="space-y-3 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-3"
                    >
                      {(decisionMode === "reject" ||
                        decisionMode === "request_more_info") && (
                        <div>
                          <label
                            htmlFor="inspect-reason-code"
                            className="block text-xs font-bold text-[#142D4E]"
                          >
                            Structured Reason Code{" "}
                            <span className="text-red-600">*</span>
                          </label>
                          <select
                            id="inspect-reason-code"
                            value={selectedReasonCode}
                            onChange={(e) =>
                              setSelectedReasonCode(e.target.value)
                            }
                            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E]"
                          >
                            {reasonCodes.map((rc) => (
                              <option key={rc.code} value={rc.code}>
                                {rc.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="inspect-notes"
                          className="block text-xs font-bold text-[#142D4E]"
                        >
                          {decisionMode === "approve"
                            ? "Optional compliance note"
                            : "Additional note (optional when reason code chosen)"}
                        </label>
                        <textarea
                          id="inspect-notes"
                          rows={2}
                          maxLength={1000}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Add context for the audit log and clinician..."
                          className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E]"
                        />
                      </div>

                      {previewMessage && (
                        <div className="rounded-lg border border-[#E7EFF7] bg-white p-2.5 text-[11px] text-slate-600">
                          <span className="font-bold text-[#142D4E]">
                            Message sent to applicant:{" "}
                          </span>
                          {previewMessage}
                        </div>
                      )}

                      {decisionError && (
                        <p
                          role="alert"
                          className="text-xs font-semibold text-red-700"
                        >
                          {decisionError}
                        </p>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setDecisionMode(null)}
                          className="rounded-lg border border-[#E7EFF7] bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={Boolean(actionKey)}
                          className={`rounded-lg px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50 ${
                            decisionMode === "approve"
                              ? "!bg-[#0dbeaf]"
                              : decisionMode === "request_more_info"
                                ? "bg-amber-700"
                                : "bg-red-700"
                          }`}
                        >
                          {actionKey ? "Saving..." : "Confirm decision"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <p className="rounded-lg bg-[#F5F8FC] p-3 text-xs text-slate-600">
                  Status is <strong>{item.verificationStatus}</strong>.
                  Decisions are only available when claimed in{" "}
                  <code>in_review</code>.
                </p>
              )}
            </section>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
