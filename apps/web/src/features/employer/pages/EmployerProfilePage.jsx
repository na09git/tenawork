import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  Eye,
  Landmark,
  Loader2,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import {
  DEFAULT_CITY_OPTIONS,
  INSTITUTION_TYPE_OPTIONS,
} from "@/features/professional/constants/preferenceOptions.js";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { updateEmployerProfile } from "@/services/employerService.js";
import { useAuthStore } from "@/store/useAuthStore.js";
import useEmployerProfile from "../hooks/useEmployerProfile.js";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200/90 bg-[#F8FAFC] pl-10 pr-3.5 text-sm font-medium text-[#142D4E] transition-all placeholder:text-slate-400 hover:border-slate-300 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:opacity-60";

export function normalizeEmployerForm(profile) {
  return {
    company_name: profile?.company_name ? String(profile.company_name) : "",
    location: profile?.location ? String(profile.location) : "",
    institution_type: profile?.institution_type
      ? String(profile.institution_type)
      : "",
  };
}

export function hasEmployerProfileChanges(form, savedProfile) {
  const baseline = normalizeEmployerForm(savedProfile);
  return (
    form.company_name.trim() !== baseline.company_name.trim() ||
    form.location.trim() !== baseline.location.trim() ||
    form.institution_type.trim() !== baseline.institution_type.trim()
  );
}

export default function EmployerProfilePage() {
  const updateUser = useAuthStore((s) => s.updateUser);
  const { profile, loading, notFound, error, refresh, setProfile } =
    useEmployerProfile();

  const [form, setForm] = useState(() => normalizeEmployerForm(profile));
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  useEffect(() => {
    setForm(normalizeEmployerForm(profile));
  }, [profile]);

  const isDirty = hasEmployerProfileChanges(form, profile);
  const isVerified =
    profile?.verification_status === "approved" ||
    profile?.verification_status === "verified";

  function handleFieldChange(field, value) {
    setValidationError("");
    setSaveError("");
    setSaveSuccess("");
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleReset() {
    setValidationError("");
    setSaveError("");
    setSaveSuccess("");
    setForm(normalizeEmployerForm(profile));
  }

  function validate() {
    const companyName = form.company_name.trim();
    const location = form.location.trim();
    const institutionType = form.institution_type.trim();

    if (!companyName) return "Institution name is required.";
    if (companyName.length > 255) {
      return "Institution name must be 255 characters or fewer.";
    }
    if (!location) return "Primary location is required.";
    if (location.length > 255) {
      return "Location must be 255 characters or fewer.";
    }
    if (!institutionType) return "Please select an institution type.";
    return "";
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving || !isDirty) return;

    const issue = validate();
    if (issue) {
      setValidationError(issue);
      return;
    }

    setSaving(true);
    setValidationError("");
    setSaveError("");
    setSaveSuccess("");

    try {
      const updated = await updateEmployerProfile({
        company_name: form.company_name.trim(),
        location: form.location.trim(),
        institution_type: form.institution_type.trim(),
      });
      setProfile(updated);
      if (updated?.company_name) {
        updateUser({ company_name: updated.company_name });
      }
      setForm(normalizeEmployerForm(updated));
      setSaveSuccess(
        "Institution profile saved. Your changes are now live across jobs and your workspace.",
      );
    } catch (err) {
      setSaveError(
        getErrorMessage(err) || "Could not save your institution profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  // Derived values for live candidate preview card
  const previewName = form.company_name.trim() || "Your Healthcare Facility";
  const previewLocation = form.location.trim() || "Addis Ababa, Ethiopia";
  const previewType = form.institution_type.trim() || "Healthcare Institution";
  const previewInitials = previewName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || "")
    .join("");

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
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                    Institution Profile
                  </h1>
                  <VerifiedBadge
                    status={profile?.verification_status}
                    variant="employer"
                    size="md"
                  />
                </div>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-200/90">
                  Manage your organization's public identity shown to
                  healthcare professionals across job postings, candidate
                  invites, and your hiring workspace.
                </p>
              </div>
            </div>
          </div>
        </motion.header>

        {loading && !profile && !notFound ? (
          <LoadingSkeleton count={3} />
        ) : error ? (
          <ErrorBanner message={error} onRetry={refresh} />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              delay: 0.06,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="space-y-6"
          >
            {/* First-Time Setup Callout */}
            {(notFound || !profile?.company_name) && (
              <div
                role="status"
                className="flex items-start gap-3.5 rounded-2xl border border-[#18A999]/35 bg-gradient-to-r from-[#DDF5F0]/80 to-[#F2FBF9] px-5 py-4 text-sm text-[#142D4E] shadow-xs"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#18A999]/15 text-[#0F766E]">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-extrabold text-[#142D4E]">
                    Complete your facility identity
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    Set up your hospital, clinic, or organization details below
                    so clinicians immediately recognize your facility on job
                    listings.
                  </p>
                </div>
              </div>
            )}

            {/* 2-Column Workspace */}
            <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Primary Organization Form (8 / 9 cols) */}
              <form
                onSubmit={handleSubmit}
                className="space-y-6 rounded-2xl border border-[#E2ECF5] bg-white p-5 shadow-[0_8px_30px_-12px_rgba(20,45,78,0.08)] sm:p-7 lg:col-span-8 xl:col-span-8"
              >
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="text-lg font-extrabold text-[#142D4E]">
                    Organization Details
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                    This name, city, and institution category appear across your
                    dashboard, job cards, and candidate views.
                  </p>
                </div>

                {/* Inline Feedback Alerts */}
                <AnimatePresence mode="wait">
                  {(validationError || saveError) && (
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
                      <span>{validationError || saveError}</span>
                    </motion.div>
                  )}

                  {saveSuccess && (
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
                      <span>{saveSuccess}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Section 01: Brand & Legal Name */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#142D4E] text-[11px] font-extrabold text-white">
                      01
                    </span>
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#142D4E]">
                      Facility Identity
                    </h3>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="employer-company-name"
                        className="block text-xs font-bold uppercase tracking-wide text-slate-600"
                      >
                        Institution / Company Name{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[11px] text-slate-400">
                        {form.company_name.length}/255
                      </span>
                    </div>

                    <div className="relative">
                      <Building2
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="employer-company-name"
                        type="text"
                        maxLength={255}
                        value={form.company_name}
                        onChange={(e) =>
                          handleFieldChange("company_name", e.target.value)
                        }
                        placeholder="e.g. Birhan Medical Center"
                        disabled={saving}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      Use your official registered hospital, clinic, or
                      organization name matching your EFDA license.
                    </p>
                  </div>
                </div>

                <div className="h-px bg-slate-100" />

                {/* Section 02: Classification & Location */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#142D4E] text-[11px] font-extrabold text-white">
                      02
                    </span>
                    <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#142D4E]">
                      Location & Classification
                    </h3>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="employer-location"
                        className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
                      >
                        Primary Location{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <MapPin
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="employer-location"
                          type="text"
                          list="employer-city-presets"
                          maxLength={255}
                          value={form.location}
                          onChange={(e) =>
                            handleFieldChange("location", e.target.value)
                          }
                          placeholder="e.g. Addis Ababa"
                          disabled={saving}
                          className={INPUT_CLASS}
                        />
                      </div>
                      <datalist id="employer-city-presets">
                        {DEFAULT_CITY_OPTIONS.map((city) => (
                          <option key={city} value={city} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label
                        htmlFor="employer-institution-type"
                        className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
                      >
                        Institution Type{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Landmark
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <select
                          id="employer-institution-type"
                          value={form.institution_type}
                          onChange={(e) =>
                            handleFieldChange(
                              "institution_type",
                              e.target.value,
                            )
                          }
                          disabled={saving}
                          className={`${INPUT_CLASS} appearance-none pr-9`}
                        >
                          <option value="">Select institution type</option>
                          {INSTITUTION_TYPE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                  <div className="flex items-center gap-2 text-xs">
                    {isDirty ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                        Unsaved changes
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-400">
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-[#18A999]"
                          aria-hidden="true"
                        />
                        All changes synced
                      </span>
                    )}
                  </div>

                  <div className="flex w-full items-center gap-2.5 sm:w-auto">
                    {isDirty && (
                      <button
                        type="button"
                        onClick={handleReset}
                        disabled={saving}
                        className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#142D4E] disabled:opacity-50 sm:flex-initial"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Discard
                      </button>
                    )}

                    <motion.button
                      type="submit"
                      disabled={saving || !isDirty}
                      whileHover={isDirty && !saving ? { y: -1 } : undefined}
                      whileTap={isDirty && !saving ? { scale: 0.98 } : undefined}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#18A999] to-[#128C7E] px-6 text-sm font-bold text-white shadow-md shadow-[#18A999]/25 transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none sm:flex-initial"
                    >
                      {saving && (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      {saving ? "Saving..." : "Save Changes"}
                    </motion.button>
                  </div>
                </div>
              </form>

              {/* Right Column: Live Candidate Preview & Verification Card (4 cols) */}
              <aside className="space-y-5 lg:sticky lg:top-6 lg:col-span-4 xl:col-span-4">
                {/* Live Candidate Listing Preview */}
                <div className="rounded-2xl border border-[#E2ECF5] bg-white p-5 shadow-[0_8px_30px_-12px_rgba(20,45,78,0.08)]">
                  <div className="mb-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Eye
                        className="h-4 w-4 text-[#18A999]"
                        aria-hidden="true"
                      />
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#142D4E]">
                        Candidate Job Card Preview
                      </h3>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Live
                    </span>
                  </div>

                  {/* Simulated Job Listing Card */}
                  <div className="rounded-xl border border-slate-200/85 bg-gradient-to-b from-[#F8FAFC] to-white p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#142D4E] to-[#1E4273] text-sm font-extrabold tracking-tight text-white shadow-xs">
                        {previewInitials || <Building2 className="h-5 w-5" />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-extrabold text-[#142D4E]">
                            {previewName}
                          </p>
                          <VerifiedBadge
                            status={profile?.verification_status}
                            variant="employer"
                            size="sm"
                          />
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin
                              className="h-3.5 w-3.5 text-[#18A999]"
                              aria-hidden="true"
                            />
                            {previewLocation}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Briefcase
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            {previewType}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3.5 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                      How clinicians see your organization header on active job
                      openings.
                    </div>
                  </div>
                </div>

                {/* Facility License & Verification Status Card */}
                <section
                  aria-label="Facility verification status"
                  className={`relative overflow-hidden rounded-2xl border p-5 shadow-[0_8px_30px_-12px_rgba(20,45,78,0.08)] ${isVerified
                      ? "border-[#18A999]/35 bg-gradient-to-b from-[#F2FBF9] to-white"
                      : "border-[#E2ECF5] bg-white"
                    }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isVerified
                          ? "bg-[#18A999] text-white shadow-sm shadow-[#18A999]/25"
                          : "bg-[#DDF5F0] text-[#0F766E]"
                        }`}
                    >
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-extrabold text-[#142D4E]">
                          Facility Verification
                        </h2>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {isVerified
                          ? "Your EFDA / Health Bureau operating license is verified. Your Verified Facility badge is active on all postings."
                          : "Upload your facility operating license and TIN to display a Verified Facility badge and build clinician trust."}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <Link
                      to="/employer/verification"
                      className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${isVerified
                          ? "border border-[#18A999]/40 bg-white text-[#0F766E] hover:bg-[#DDF5F0]/50"
                          : "bg-[#142D4E] text-white shadow-xs hover:bg-[#1C3D69]"
                        }`}
                    >
                      <span>
                        {isVerified
                          ? "View Verification Credentials"
                          : "Manage Verification"}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </section>
              </aside>
            </div>
          </motion.div>
        )}
      </div>
    </MotionConfig>
  );
}
