import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  ShieldCheck,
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
  { key: "submitted", label: "Submitted" },
  { key: "pending", label: "Under Review" },
  { key: "verified", label: "Verified" },
];

export function StatusTimeline({ status, verifiedAt, notes }) {
  const isRejected = status === "rejected";
  const currentIndex =
    status === "verified" ? 2 : status === "pending" ? 1 : isRejected ? 1 : -1;

  return (
    <section
      aria-label="Verification progress"
      className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
          Verification Timeline
        </h2>
        {verifiedAt && status === "verified" && (
          <span className="text-xs font-semibold text-[#0F766E]">
            Verified on {new Date(verifiedAt).toLocaleDateString()}
          </span>
        )}
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((step, index) => {
          const completed = index <= currentIndex && !(isRejected && index === 1);
          const activeReview = index === 1 && status === "pending";
          const failedReview = index === 1 && isRejected;

          return (
            <li
              key={step.key}
              className={`flex items-center gap-3 rounded-xl border p-3.5 ${
                failedReview
                  ? "border-red-200 bg-red-50"
                  : completed
                    ? "border-[#18A999]/35 bg-[#DDF5F0]/50"
                    : "border-[#E7EFF7] bg-[#F5F8FC]/60"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                  failedReview
                    ? "bg-red-100 text-red-700"
                    : completed
                      ? "bg-[#18A999] text-white"
                      : "bg-white text-slate-400"
                }`}
              >
                {failedReview ? (
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                ) : activeReview ? (
                  <Clock className="h-4 w-4" aria-hidden="true" />
                ) : completed ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#142D4E]">{step.label}</p>
                <p className="text-xs text-slate-500">
                  {failedReview
                    ? "Rejected — re-upload needed"
                    : activeReview
                      ? "In progress"
                      : completed
                        ? "Completed"
                        : "Pending"}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {isRejected && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <AlertTriangle
            className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-extrabold text-red-900">
              Reason for rejection
            </p>
            <p className="mt-1 whitespace-pre-line text-sm font-medium text-red-800">
              {notes ||
                "Your verification submission could not be approved. Please check your details and upload a clearer document below."}
            </p>
            <p className="mt-1 text-xs text-red-700">
              Update the fields or replace the files below and re-submit to request another review.
            </p>
          </div>
        </div>
      )}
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
      formData.append(
        "facility_license_number",
        facilityLicenseNumber.trim(),
      );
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
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-[#142D4E] sm:text-2xl">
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
            <p className="mt-1 text-sm text-slate-500">
              {isEmployer
                ? "Verify your institution with EFDA / Regional Health Bureau documents to display a Verified Facility badge on every job posting."
                : "Verify your practicing license to build trust with hospitals and clinics across Ethiopia."}
            </p>
          </div>
        </div>
      </header>

      <VerificationBanner role={user?.role} />

      {loading && !statusData ? (
        <LoadingSkeleton count={3} />
      ) : error && !statusData ? (
        <ErrorBanner message={error} onRetry={refresh} />
      ) : (
        <>
          <StatusTimeline
            status={verificationStatus}
            verifiedAt={statusData?.verified_at}
            notes={statusData?.verification_notes}
          />

          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7"
          >
            <div>
              <h2 className="text-lg font-extrabold text-[#142D4E]">
                {verificationStatus === "verified"
                  ? "Update Submitted Credentials"
                  : verificationStatus === "rejected"
                    ? "Re-submit Verification Documents"
                    : "Submit Verification Documents"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Accepted formats: PDF, JPG, PNG, or WebP (max 5MB per file).
              </p>
            </div>

            {(fileError || submitError) && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {fileError || submitError}
              </div>
            )}

            {submitSuccess && (
              <div
                role="status"
                className="rounded-xl border border-[#18A999]/35 bg-[#DDF5F0]/60 px-4 py-3 text-sm font-semibold text-[#0F6E64]"
              >
                {submitSuccess}
              </div>
            )}

            {isEmployer ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="facility-license-number"
                      className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                    >
                      Facility License Number{" "}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="facility-license-number"
                      type="text"
                      value={facilityLicenseNumber}
                      onChange={(e) => setFacilityLicenseNumber(e.target.value)}
                      placeholder="e.g. AAHB-FAC-2026-0412"
                      maxLength={100}
                      required
                      className="h-11 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 px-3.5 text-sm text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="facility-tin-number"
                      className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                    >
                      TIN Number <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="facility-tin-number"
                      type="text"
                      value={tinNumber}
                      onChange={(e) => setTinNumber(e.target.value)}
                      placeholder="e.g. 0012345678"
                      maxLength={50}
                      required
                      className="h-11 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 px-3.5 text-sm text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                    />
                  </div>
                </div>

                <DocumentDropzone
                  label="Facility Operating License Document"
                  required={!statusData?.license_document_url}
                  file={licenseFile}
                  existingUrl={licenseDocUrl}
                  onFileChange={setLicenseFile}
                  onError={setFileError}
                />
              </>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="pro-license-number"
                      className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                    >
                      Practicing License Number{" "}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="pro-license-number"
                      type="text"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                      placeholder="e.g. EFDA-RN-2026-1190"
                      maxLength={100}
                      required
                      className="h-11 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 px-3.5 text-sm text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pro-license-expiry"
                      className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                    >
                      License Expiry Date{" "}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="pro-license-expiry"
                      type="date"
                      value={licenseExpiryDate}
                      onChange={(e) => setLicenseExpiryDate(e.target.value)}
                      required
                      className="h-11 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 px-3.5 text-sm text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                    />
                  </div>
                </div>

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
              </>
            )}

            {(licenseDocUrl || degreeDocUrl) && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] px-4 py-3 text-xs text-slate-600">
                <span className="font-bold text-[#142D4E]">
                  On-file documents:
                </span>
                {licenseDocUrl && (
                  <a
                    href={licenseDocUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#0F766E] hover:underline"
                  >
                    License Document
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {degreeDocUrl && (
                  <a
                    href={degreeDocUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#0F766E] hover:underline"
                  >
                    Degree Certificate
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18A999] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#0F8F82] disabled:opacity-60"
              >
                {submitting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {submitting
                  ? "Uploading documents..."
                  : verificationStatus === "pending"
                    ? "Update Submission"
                    : "Submit for Verification"}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
