import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldCheck,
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
  "h-11 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 px-3.5 text-sm text-[#142D4E] transition placeholder:text-slate-400 hover:border-[#18A999]/60 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:opacity-60";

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

  function handleFieldChange(field, value) {
    setValidationError("");
    setSaveError("");
    setSaveSuccess("");
    setForm((prev) => ({ ...prev, [field]: value }));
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
      setSaveSuccess("Institution profile saved. Your changes are now live across jobs and your workspace.");
    } catch (err) {
      setSaveError(
        getErrorMessage(err) || "Could not save your institution profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-[#142D4E] sm:text-2xl">
                Institution Profile
              </h1>
              <VerifiedBadge
                status={profile?.verification_status}
                variant="employer"
                size="md"
              />
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Manage your organization details shown to healthcare professionals on every job posting.
            </p>
          </div>
        </div>
      </header>

      {loading && !profile && !notFound ? (
        <LoadingSkeleton count={3} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={refresh} />
      ) : (
        <>
          {(notFound || !profile?.company_name) && (
            <div
              role="status"
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#18A999]/30 bg-[#DDF5F0]/55 px-5 py-3.5 text-sm text-[#142D4E]"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
              <p className="font-medium">
                Set up your hospital or clinic profile below so candidates recognize your organization on job listings.
              </p>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7"
          >
            <div>
              <h2 className="text-lg font-extrabold text-[#142D4E]">
                Organization Details
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                This name and institution type appear across your dashboard, job cards, and candidate views.
              </p>
            </div>

            {(validationError || saveError) && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {validationError || saveError}
              </div>
            )}

            {saveSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-[#18A999]/35 bg-[#DDF5F0]/60 px-4 py-3 text-sm font-semibold text-[#0F6E64]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{saveSuccess}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="employer-company-name"
                className="mb-1.5 block text-sm font-bold text-[#142D4E]"
              >
                Institution / Company Name{" "}
                <span className="text-red-600">*</span>
              </label>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="employer-location"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Location <span className="text-red-600">*</span>
                </label>
                <input
                  id="employer-location"
                  type="text"
                  list="employer-city-presets"
                  maxLength={255}
                  value={form.location}
                  onChange={(e) => handleFieldChange("location", e.target.value)}
                  placeholder="e.g. Addis Ababa"
                  disabled={saving}
                  className={INPUT_CLASS}
                />
                <datalist id="employer-city-presets">
                  {DEFAULT_CITY_OPTIONS.map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="employer-institution-type"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Institution Type <span className="text-red-600">*</span>
                </label>
                <select
                  id="employer-institution-type"
                  value={form.institution_type}
                  onChange={(e) =>
                    handleFieldChange("institution_type", e.target.value)
                  }
                  disabled={saving}
                  className={INPUT_CLASS}
                >
                  <option value="">Select institution type</option>
                  {INSTITUTION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7EFF7] pt-4">
              <p className="text-xs text-slate-400">
                {isDirty
                  ? "You have unsaved changes."
                  : "All changes saved."}
              </p>

              <button
                type="submit"
                disabled={saving || !isDirty}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18A999] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#0F8F82] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>

          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F8FC] text-[#0F766E]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#142D4E]">
                  Facility License &amp; Verification
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Upload or inspect your facility operating license and TIN to keep your Verified Facility badge active.
                </p>
              </div>
            </div>
            <Link
              to="/employer/verification"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] px-4 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E]"
            >
              Manage Verification
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
