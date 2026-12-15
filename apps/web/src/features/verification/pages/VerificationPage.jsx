import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  Hash,
  Info,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  resolveVerificationAssetUrl,
  submitVerificationDocuments,
} from "@/services/verificationService.js";
import { useAuthStore } from "@/store/useAuthStore.js";
import DocumentDropzone from "../components/DocumentDropzone.jsx";
import VerificationBanner from "../components/VerificationBanner.jsx";
import VerifiedBadge from "../components/VerifiedBadge.jsx";
import useVerificationStatus from "../hooks/useVerificationStatus.js";

const STEPS = [
  {
    key: "submitted",
    label: "Documents Submitted",
    description: "Credentials & license uploaded",
  },
  {
    key: "pending",
    label: "Compliance Review",
    description: "EFDA / Health Bureau check",
  },
  {
    key: "verified",
    label: "Verified Status",
    description: "Official trust badge active",
  },
];

export function StatusTimeline({ status, verifiedAt, notes }) {
  const normalized =
    status === "verified" ? "approved" : status === "pending" ? "submitted" : status;
  const isApproved = normalized === "approved";
  const isInQueue = normalized === "submitted" || normalized === "in_review";
  const needsAttention =
    normalized === "rejected" ||
    normalized === "needs_more_info" ||
    normalized === "expired";
  const currentIndex = isApproved ? 2 : isInQueue || needsAttention ? 1 : -1;

  // Progress bar percentage for desktop horizontal connector
  const progressPercent = isApproved ? "100%" : currentIndex >= 1 ? "50%" : "0%";

  return (
    <section
      aria-label="Verification progress"
      className="relative overflow-hidden rounded-2xl border border-[#E2ECF5] bg-white p-5 shadow-[0_8px_30px_-12px_rgba(20,45,78,0.08)] sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#18A999]" />
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Verification Progress
          </h2>
        </div>

        {verifiedAt && isApproved ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DDF5F0] px-3 py-1 text-xs font-bold text-[#0F766E]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Verified on {new Date(verifiedAt).toLocaleDateString()}
          </span>
        ) : isInQueue ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200/80">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {normalized === "in_review"
              ? "Active compliance inspection"
              : "Typically reviewed within 24 hrs"}
          </span>
        ) : null}
      </div>

      {/* Connected Stepper */}
      <div className="relative">
        {/* Background & Active Connector Line (Desktop) */}
        <div
          aria-hidden="true"
          className="absolute left-8 right-8 top-6 hidden h-0.5 bg-slate-100 sm:block"
        >
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: progressPercent }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className={`h-full ${needsAttention
              ? "bg-red-400"
              : "bg-gradient-to-r from-[#18A999] to-[#0F766E]"
              }`}
          />
        </div>

        <ol className="relative grid gap-3 sm:grid-cols-3 sm:gap-4">
          {STEPS.map((step, index) => {
            const completed =
              index <= currentIndex && !(needsAttention && index === 1);
            const activeReview = index === 1 && isInQueue;
            const failedReview = index === 1 && needsAttention;

            return (
              <li
                key={step.key}
                className={`group relative flex items-start gap-3.5 rounded-xl border p-3.5 transition-all sm:flex-col sm:items-center sm:p-4 sm:text-center ${failedReview
                  ? "border-red-200/90 bg-red-50/70"
                  : activeReview
                    ? "border-[#18A999]/50 bg-[#F2FBF9] shadow-sm shadow-[#18A999]/10"
                    : completed
                      ? "border-[#18A999]/30 bg-white"
                      : "border-slate-200/75 bg-slate-50/50"
                  }`}
              >
                <span
                  className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold shadow-xs transition-transform ${failedReview
                    ? "bg-red-600 text-white ring-4 ring-red-100"
                    : activeReview
                      ? "bg-[#142D4E] text-white ring-4 ring-[#18A999]/20"
                      : completed
                        ? "bg-[#18A999] text-white ring-4 ring-[#DDF5F0]"
                        : "border border-slate-200 bg-white text-slate-400"
                    }`}
                >
                  {failedReview ? (
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  ) : activeReview ? (
                    <Clock className="h-4 w-4 text-[#2CE6D1]" aria-hidden="true" />
                  ) : completed ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    index + 1
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#142D4E]">
                    {step.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {failedReview
                      ? "Action required — re-upload"
                      : activeReview
                        ? "Compliance check in progress"
                        : completed
                          ? step.description
                          : "Awaiting previous step"}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Rejection / Needs More Info / Expired Callout */}
      <AnimatePresence>
        {needsAttention && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            role="alert"
            className={`mt-5 flex items-start gap-3.5 rounded-xl border p-4 ${
              normalized === "needs_more_info"
                ? "border-amber-200 bg-amber-50"
                : "border-red-200 bg-gradient-to-r from-red-50 to-red-50/60"
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                normalized === "needs_more_info"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-red-100 text-red-700"
              }`}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="text-sm">
              <p
                className={`font-extrabold ${
                  normalized === "needs_more_info" ? "text-amber-950" : "text-red-950"
                }`}
              >
                {normalized === "expired"
                  ? "License expired — renewal required"
                  : normalized === "needs_more_info"
                    ? "Additional information requested"
                    : "Verification requires updates"}
              </p>
              <p
                className={`mt-1 whitespace-pre-line font-medium leading-relaxed ${
                  normalized === "needs_more_info" ? "text-amber-900" : "text-red-800"
                }`}
              >
                {notes ||
                  "Your verification submission requires updated documentation below."}
              </p>
              <p
                className={`mt-1.5 text-xs font-medium ${
                  normalized === "needs_more_info" ? "text-amber-800" : "text-red-700"
                }`}
              >
                Update the highlighted details or replace your files below and
                re-submit for priority review.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export default function VerificationPage() {
  const user = useAuthStore((s) => s.user);
  const isEmployer = user?.role === "EMPLOYER";
  const { statusData, loading, error, refresh, setStatusData } =
    useVerificationStatus();

  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [facilityLicenseNumber, setFacilityLicenseNumber] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [licenseFile, setLicenseFile] = useState(null);
  const [degreeFile, setDegreeFile] = useState(null);

  const [fileError, setFileError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!statusData) return;
    if (statusData.license_number) setLicenseNumber(statusData.license_number);
    if (statusData.license_expiry_date) {
      setLicenseExpiryDate(String(statusData.license_expiry_date).slice(0, 10));
    }
    if (statusData.facility_license_number) {
      setFacilityLicenseNumber(statusData.facility_license_number);
    }
    if (statusData.tin_number) setTinNumber(statusData.tin_number);
  }, [statusData]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSubmitSuccess(null);

    const formData = new FormData();

    if (isEmployer) {
      if (!facilityLicenseNumber.trim()) {
        setSubmitError("Facility operating license number is required.");
        return;
      }
      if (!tinNumber.trim()) {
        setSubmitError("TIN number is required.");
        return;
      }
      if (!licenseFile && !statusData?.license_document_url) {
        setSubmitError("Please attach your facility operating license file.");
        return;
      }
      formData.append("facility_license_number", facilityLicenseNumber.trim());
      formData.append("tin_number", tinNumber.trim());
      if (licenseFile) formData.append("license_document", licenseFile);
    } else {
      if (!licenseNumber.trim()) {
        setSubmitError("Practicing license number is required.");
        return;
      }
      if (!licenseExpiryDate) {
        setSubmitError("License expiry date is required.");
        return;
      }
      if (!licenseFile && !statusData?.license_document_url) {
        setSubmitError("Please attach your EFDA / Health Bureau license file.");
        return;
      }
      formData.append("license_number", licenseNumber.trim());
      formData.append("license_expiry_date", licenseExpiryDate);
      if (licenseFile) formData.append("license_document", licenseFile);
      if (degreeFile) formData.append("degree_document", degreeFile);
    }

    setSubmitting(true);
    try {
      const updated = await submitVerificationDocuments(formData);
      setStatusData(updated);
      setLicenseFile(null);
      setDegreeFile(null);
      setSubmitSuccess(
        "Verification documents submitted. Our compliance team will review them shortly.",
      );
    } catch (err) {
      setSubmitError(
        getErrorMessage(err) || "Failed to submit verification documents.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const verificationStatus = statusData?.verification_status || "unverified";
  const licenseDocUrl = resolveVerificationAssetUrl(
    statusData?.license_document_url,
  );
  const degreeDocUrl = resolveVerificationAssetUrl(
    statusData?.degree_document_url,
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-7xl space-y-6 pb-12">
        {/* Executive Hero Header */}
        <motion.header
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-2xl border border-[#142D4E]/10 bg-gradient-to-br from-[#142D4E] via-[#193860] to-[#112642] p-6 text-white shadow-[0_20px_45px_-20px_rgba(20,45,78,0.45)] sm:p-7"
        >
          {/* Ambient radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[#18A999]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[#18A999]/10 blur-2xl"
          />

          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#3BE8D3] ring-1 ring-inset ring-white/15 backdrop-blur-md">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    {isEmployer
                      ? "Facility Verification"
                      : "Healthcare Credential Verification"}
                  </h1>
                  <VerifiedBadge
                    status={verificationStatus}
                    variant={isEmployer ? "employer" : "professional"}
                    size="md"
                  />
                </div>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-200/90">
                  {isEmployer
                    ? "Verify your institution with EFDA or Regional Health Bureau credentials to display an official Verified Facility badge across all job listings."
                    : "Verify your practicing license to unlock priority visibility and build instant trust with hospitals and clinics across Ethiopia."}
                </p>
              </div>
            </div>
          </div>
        </motion.header>

        <VerificationBanner role={user?.role} />

        {loading && !statusData ? (
          <LoadingSkeleton count={3} />
        ) : error && !statusData ? (
          <ErrorBanner message={error} onRetry={refresh} />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <StatusTimeline
              status={verificationStatus}
              verifiedAt={statusData?.verified_at}
              notes={statusData?.verification_notes}
            />

            {/* Main 2-Column Workspace */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* Primary Credential Form (8 Cols) */}
              <form
                onSubmit={handleSubmit}

                className="space-y-6 rounded-2xl border border-[#E2ECF5] bg-white p-5 shadow-[0_8px_30px_-12px_rgba(20,45,78,0.08)] sm:p-7 lg:col-span-8 xl:col-span-9"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-extrabold text-[#142D4E]">
                    {verificationStatus === "approved" || verificationStatus === "verified"
                      ? "Update Submitted Credentials"
                      : ["rejected", "needs_more_info", "expired"].includes(verificationStatus)
                        ? "Re-submit Verification Documents"
                        : "Submit Verification Documents"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                    Ensure all text, stamps, and expiration dates on uploaded
                    documents are clearly legible.
                  </p>
                </div>

                {/* Inline Feedback Alerts */}
                <AnimatePresence mode="wait">
                  {(fileError || submitError) && (
                    <motion.div
                      key="error-alert"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      role="alert"
                      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                        aria-hidden="true"
                      />
                      <span>{fileError || submitError}</span>
                    </motion.div>
                  )}

                  {submitSuccess && (
                    <motion.div
                      key="success-alert"
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      role="status"
                      className="flex items-start gap-3 rounded-xl border border-[#18A999]/35 bg-[#DDF5F0]/70 px-4 py-3 text-sm font-semibold text-[#0F6E64]"
                    >
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                        aria-hidden="true"
                      />
                      <span>{submitSuccess}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Step 01: License & Registration Details */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#142D4E] text-[11px] font-extrabold text-white">
                      01
                    </span>
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#142D4E]">
                      {isEmployer
                        ? "Facility Registration Details"
                        : "Practicing License Details"}
                    </h3>
                  </div>

                  {isEmployer ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="facility-license-number"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
                        >
                          Facility License Number{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Building2
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                          />
                          <input
                            id="facility-license-number"
                            type="text"
                            value={facilityLicenseNumber}
                            onChange={(e) =>
                              setFacilityLicenseNumber(e.target.value)
                            }
                            placeholder="e.g. AAHB-FAC-2026-0412"
                            maxLength={100}
                            required
                            className="h-11 w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] pl-10 pr-3.5 text-sm font-medium text-[#142D4E] placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="facility-tin-number"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
                        >
                          TIN Number <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Hash
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                          />
                          <input
                            id="facility-tin-number"
                            type="text"
                            value={tinNumber}
                            onChange={(e) => setTinNumber(e.target.value)}
                            placeholder="e.g. 0012345678"
                            maxLength={50}
                            required
                            className="h-11 w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] pl-10 pr-3.5 text-sm font-medium text-[#142D4E] placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="pro-license-number"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
                        >
                          Practicing License Number{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Award
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                          />
                          <input
                            id="pro-license-number"
                            type="text"
                            value={licenseNumber}
                            onChange={(e) => setLicenseNumber(e.target.value)}
                            placeholder="e.g. EFDA-RN-2026-1190"
                            maxLength={100}
                            required
                            className="h-11 w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] pl-10 pr-3.5 text-sm font-medium text-[#142D4E] placeholder:text-slate-400 transition-all hover:border-slate-300 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="pro-license-expiry"
                          className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
                        >
                          License Expiry Date{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <Calendar
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                          />
                          <input
                            id="pro-license-expiry"
                            type="date"
                            value={licenseExpiryDate}
                            onChange={(e) =>
                              setLicenseExpiryDate(e.target.value)
                            }
                            required
                            className="h-11 w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] pl-10 pr-3.5 text-sm font-medium text-[#142D4E] transition-all hover:border-slate-300 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="h-px bg-slate-100" />

                {/* Step 02: Document Uploads */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#142D4E] text-[11px] font-extrabold text-white">
                        02
                      </span>
                      <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#142D4E]">
                        Supporting Documents
                      </h3>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400">
                      PDF, JPG, PNG, WebP • Max 5MB
                    </span>
                  </div>

                  {isEmployer ? (
                    <DocumentDropzone
                      label="Facility Operating License Document"
                      required={!statusData?.license_document_url}
                      file={licenseFile}
                      existingUrl={licenseDocUrl}
                      onFileChange={setLicenseFile}
                      onError={setFileError}
                    />
                  ) : (
                    <div className="space-y-4">
                      <DocumentDropzone
                        label="Practicing License (EFDA / Regional Health Bureau)"
                        required={!statusData?.license_document_url}
                        file={licenseFile}
                        existingUrl={licenseDocUrl}
                        onFileChange={setLicenseFile}
                        onError={setFileError}
                      />

                      <DocumentDropzone
                        label="Degree / Clinical Qualification Certificate (Optional)"
                        file={degreeFile}
                        existingUrl={degreeDocUrl}
                        onFileChange={setDegreeFile}
                        onError={setFileError}
                      />
                    </div>
                  )}
                </div>

                {/* Form Action Footer */}
                <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                  <p className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Lock className="h-3.5 w-3.5 text-[#18A999]" aria-hidden="true" />
                    Encrypted & reviewed strictly by authorized compliance officers
                  </p>

                  <motion.button
                    type="submit"
                    disabled={submitting || verificationStatus === "in_review"}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#18A999] to-[#128C7E] px-6 text-sm font-bold text-white shadow-md shadow-[#18A999]/25 transition-all hover:brightness-105 disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
                  >
                    {submitting ? (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    )}
                    {submitting
                      ? "Uploading documents..."
                      : verificationStatus === "in_review"
                        ? "Under Active Review"
                        : verificationStatus === "submitted" || verificationStatus === "pending"
                          ? "Update Submission"
                          : "Submit for Verification"}
                  </motion.button>
                </div>
              </form>

              {/* Right Sidebar: On-File Vault & Trust Benefits (4 Cols) */}
              <aside className="space-y-5 lg:sticky lg:top-6 lg:col-span-4 xl:col-span-3">
                {/* On-File Document Vault */}
                {(licenseDocUrl || degreeDocUrl) && (
                  <div className="rounded-2xl border border-[#E2ECF5] bg-white p-5 shadow-[0_8px_30px_-12px_rgba(20,45,78,0.08)]">
                    <div className="mb-3.5 flex items-center gap-2">
                      <FileCheck2
                        className="h-4 w-4 text-[#18A999]"
                        aria-hidden="true"
                      />
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#142D4E]">
                        On-File Document Vault
                      </h3>
                    </div>

                    <div className="space-y-2.5">
                      {licenseDocUrl && (
                        <a
                          href={licenseDocUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center justify-between rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 transition-all hover:border-[#18A999]/50 hover:bg-[#F2FBF9]"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DDF5F0] text-[#0F766E]">
                              <FileText className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-[#142D4E] group-hover:text-[#0F766E]">
                                {isEmployer
                                  ? "Operating License"
                                  : "Practicing License"}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Uploaded credential
                              </p>
                            </div>
                          </div>
                          <ExternalLink
                            className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F766E]"
                            aria-hidden="true"
                          />
                        </a>
                      )}

                      {degreeDocUrl && (
                        <a
                          href={degreeDocUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center justify-between rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 transition-all hover:border-[#18A999]/50 hover:bg-[#F2FBF9]"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DDF5F0] text-[#0F766E]">
                              <Award className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-[#142D4E] group-hover:text-[#0F766E]">
                                Degree Certificate
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Academic qualification
                              </p>
                            </div>
                          </div>
                          <ExternalLink
                            className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F766E]"
                            aria-hidden="true"
                          />
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Why Get Verified Card */}
                <div className="rounded-2xl border border-[#E2ECF5] bg-gradient-to-b from-white to-[#F8FAFC] p-5 shadow-[0_8px_30px_-12px_rgba(20,45,78,0.06)]">
                  <div className="flex items-center gap-2 text-[#142D4E]">
                    <Sparkles
                      className="h-4 w-4 text-[#18A999]"
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider">
                      {isEmployer
                        ? "Verified Facility Perks"
                        : "Why Verify Credentials?"}
                    </h3>
                  </div>

                  <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#18A999]"
                        aria-hidden="true"
                      />
                      <span>
                        {isEmployer
                          ? "Display an official Verified Facility badge on every job post to attract top clinicians."
                          : "Stand out to hiring hospitals and clinics with an official Verified Clinician badge."}
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#18A999]"
                        aria-hidden="true"
                      />
                      <span>
                        {isEmployer
                          ? "Higher applicant conversion and priority placement in employer searches."
                          : "Faster shortlisting when facilities filter for pre-verified EFDA license holders."}
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#18A999]"
                        aria-hidden="true"
                      />
                      <span>
                        Automated renewal reminders before your license expiry
                        date approaches.
                      </span>
                    </li>
                  </ul>

                  <div className="mt-4 rounded-xl border border-slate-200/70 bg-white p-3 text-[11.5px] text-slate-500">
                    <div className="flex items-start gap-2">
                      <Info
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#142D4E]"
                        aria-hidden="true"
                      />
                      <p>
                        Need help with EFDA or Regional Health Bureau formats?
                        Ensure your full name and license number match your
                        profile.
                      </p>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </motion.div>
        )}
      </div>
    </MotionConfig>
  );
}
