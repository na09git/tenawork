import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import {
  DEFAULT_CITY_OPTIONS,
  INSTITUTION_TYPE_OPTIONS,
} from "@/features/professional/constants/preferenceOptions.js";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";
import PasswordChangeForm from "@/features/auth/components/PasswordChangeForm.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import { uploadCurrentUserPhoto } from "@/services/authService.js";
import { updateProfile } from "@/services/profileService.js";
import { useAuthStore } from "@/store/useAuthStore.js";
import { resolveProfilePhotoUrl } from "@/utils/profilePhoto.js";
import useEmployerProfile from "../hooks/useEmployerProfile.js";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F766E]/10 disabled:cursor-not-allowed disabled:opacity-60";
const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;
const PROFILE_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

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
  return Object.keys(baseline).some(
    (key) => form[key].trim() !== baseline[key].trim(),
  );
}

function validate({ company_name, location, institution_type }) {
  if (!company_name.trim()) return "Enter your institution name.";
  if (company_name.trim().length > 255) {
    return "Institution name must be 255 characters or fewer.";
  }
  if (!location.trim()) return "Enter your primary location.";
  if (location.trim().length > 255) {
    return "Location must be 255 characters or fewer.";
  }
  if (!institution_type.trim()) return "Select an institution type.";
  return "";
}

export default function EmployerProfilePage() {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const photoInputRef = useRef(null);
  const { profile, loading, notFound, error, refresh, setProfile } =
    useEmployerProfile();

  const [form, setForm] = useState(() => normalizeEmployerForm(profile));
  const [saving, setSaving] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(() =>
    resolveProfilePhotoUrl(user?.photo, user?.updated_at),
  );
  const [photoFile, setPhotoFile] = useState(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoMessage, setPhotoMessage] = useState({ type: "", text: "" });
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setForm(normalizeEmployerForm(profile));
  }, [profile]);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(resolveProfilePhotoUrl(user?.photo, user?.updated_at));
    }
    setPhotoFailed(false);
  }, [photoFile, user?.photo, user?.updated_at]);

  const isDirty = hasEmployerProfileChanges(form, profile);
  const hasPendingChanges = isDirty || Boolean(photoFile);
  const isVerified = ["approved", "verified"].includes(
    profile?.verification_status,
  );

  function clearMessages() {
    setFormError("");
    setSuccess("");
  }

  function setField(field) {
    return (e) => {
      clearMessages();
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };
  }

  function handleReset() {
    clearMessages();
    setForm(normalizeEmployerForm(profile));
    if (photoPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(null);
    setPhotoPreview(resolveProfilePhotoUrl(user?.photo, user?.updated_at));
    setPhotoMessage({ type: "", text: "" });
  }

  function handlePhotoSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!PROFILE_PHOTO_TYPES.includes(file.type)) {
      setPhotoMessage({
        type: "error",
        text: "Choose a JPEG, PNG, or WebP image.",
      });
      return;
    }
    if (file.size > MAX_PROFILE_PHOTO_BYTES) {
      setPhotoMessage({
        type: "error",
        text: "Photo must be 2 MB or smaller.",
      });
      return;
    }

    if (photoPreview?.startsWith("blob:")) {
      URL.revokeObjectURL(photoPreview);
    }
    const localPreview = URL.createObjectURL(file);
    setPhotoPreview(localPreview);
    setPhotoFile(file);
    setPhotoFailed(false);
    setPhotoMessage({
      type: "success",
      text: "New photo ready — click Save changes below.",
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving || !hasPendingChanges) return;

    const issue = isDirty ? validate(form) : "";
    if (issue) {
      setFormError(issue);
      return;
    }

    setSaving(true);
    clearMessages();
    try {
      if (isDirty) {
        const updated = await updateProfile("EMPLOYER", {
          company_name: form.company_name.trim(),
          location: form.location.trim(),
          institution_type: form.institution_type.trim(),
        });
        setProfile(updated);
        if (updated?.company_name) {
          updateUser({ company_name: updated.company_name });
        }
        setForm(normalizeEmployerForm(updated));
      }

      if (photoFile) {
        const pendingPreview = photoPreview;
        const updatedUser = await uploadCurrentUserPhoto(photoFile, {
          full_name: user?.full_name,
          email: user?.email,
        });
        setPhotoPreview(
          resolveProfilePhotoUrl(
            updatedUser.photo,
            updatedUser.updated_at || Date.now(),
          ),
        );
        setPhotoFile(null);
        setPhotoMessage({ type: "success", text: "Profile photo updated." });
        if (pendingPreview?.startsWith("blob:")) {
          URL.revokeObjectURL(pendingPreview);
        }
      }
      setSuccess("Changes saved.");
    } catch (err) {
      setFormError(
        getErrorMessage(err) || "Could not save your profile. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const name = form.company_name.trim() || "Institution name";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Centered Identity Section (No Banner) */}
      <header className="flex flex-col items-center text-center">
        <div className="relative">
          <div
            aria-hidden="true"
            className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#142D4E] to-[#0F766E] text-3xl font-bold tracking-tight text-white shadow-lg ring-4 ring-white sm:h-32 sm:w-32 sm:text-4xl"
          >
            {photoPreview && !photoFailed ? (
              <img
                src={photoPreview}
                alt=""
                className="h-full w-full object-cover"
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              initials
            )}
          </div>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoSelect}
            disabled={saving}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={saving}
            title="Change profile photo"
            aria-label="Change profile photo"
            className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#0F766E] text-white shadow transition hover:bg-[#0B5F59] disabled:cursor-wait disabled:opacity-70"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {photoMessage.text && (
          <p
            role={photoMessage.type === "error" ? "alert" : "status"}
            className={`mt-2 text-xs font-medium ${
              photoMessage.type === "error" ? "text-red-600" : "text-[#0F766E]"
            }`}
          >
            {photoMessage.text}
          </p>
        )}

        <p className="mt-2 text-xs text-slate-400">
          Click the camera icon to upload JPG, PNG, or WebP (max 2MB).
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <h1 className="max-w-full break-words text-2xl font-bold tracking-tight text-[#142D4E] sm:text-3xl">
            {name}
          </h1>
          <VerifiedBadge
            status={profile?.verification_status}
            variant="employer"
            size="md"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
            <Building2
              className="h-3.5 w-3.5 text-[#0F766E]"
              aria-hidden="true"
            />
            {form.institution_type || "Type not set"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
            <MapPin className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            {form.location.trim() || "Location not set"}
          </span>
        </div>
      </header>

      {loading && !profile && !notFound ? (
        <div className="mt-10">
          <LoadingSkeleton count={3} />
        </div>
      ) : error ? (
        <div className="mt-10">
          <ErrorBanner message={error} onRetry={refresh} />
        </div>
      ) : (
        <div className="mt-10 space-y-6">
          {/* Full-Width Horizontal Form Card */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="border-b border-slate-100 px-6 py-5 sm:px-8">
              <h2 className="text-base font-semibold text-[#142D4E]">
                Organization details
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {notFound || !profile?.company_name
                  ? "Complete all three fields so clinicians can recognize your facility."
                  : "Keep your public institution information accurate across job postings."}
              </p>
            </div>

            <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="company-name"
                  className="block text-sm font-medium text-slate-900"
                >
                  Institution name
                </label>
                <input
                  id="company-name"
                  type="text"
                  maxLength={255}
                  value={form.company_name}
                  onChange={setField("company_name")}
                  placeholder="Birhan Medical Center"
                  disabled={saving}
                  className={INPUT_CLASS}
                />
                <p className="text-xs text-slate-400">
                  Name on your operating license.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="institution-type"
                  className="block text-sm font-medium text-slate-900"
                >
                  Institution type
                </label>
                <select
                  id="institution-type"
                  value={form.institution_type}
                  onChange={setField("institution_type")}
                  disabled={saving}
                  className={INPUT_CLASS}
                >
                  <option value="">Select a type</option>
                  {INSTITUTION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400">
                  Category shown on job cards.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="location"
                  className="block text-sm font-medium text-slate-900"
                >
                  Primary location
                </label>
                <input
                  id="location"
                  type="text"
                  list="city-presets"
                  maxLength={255}
                  value={form.location}
                  onChange={setField("location")}
                  placeholder="Addis Ababa"
                  disabled={saving}
                  className={INPUT_CLASS}
                />
                <datalist id="city-presets">
                  {DEFAULT_CITY_OPTIONS.map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>
                <p className="text-xs text-slate-400">
                  City of your main facility.
                </p>
              </div>
            </div>

            {/* Bottom Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 bg-slate-50/80 px-6 py-4 sm:px-8">
              <div aria-live="polite" className="text-sm font-medium">
                {formError ? (
                  <span className="text-red-600">{formError}</span>
                ) : success ? (
                  <span className="inline-flex items-center gap-1.5 text-[#0F766E]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {success}
                  </span>
                ) : hasPendingChanges ? (
                  <span className="text-amber-600">
                    You have unsaved changes
                  </span>
                ) : (
                  <span className="text-slate-400">All changes saved</span>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={!hasPendingChanges || saving}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Discard
                </button>
                <button
                  type="submit"
                  disabled={!hasPendingChanges || saving}
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#142D4E] px-5 text-sm font-medium text-white transition hover:bg-[#1E3F6B] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving && (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </div>
          </form>

          {/* Horizontal Verification Strip */}
          <section
            className={`flex flex-col items-start justify-between gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center sm:px-8 ${
              isVerified
                ? "border-[#0F766E]/25 bg-[#F0FDFA]"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex items-start gap-4 sm:items-center">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  isVerified
                    ? "bg-[#0F766E] text-white"
                    : "bg-slate-100 text-[#142D4E]"
                }`}
              >
                {isVerified ? (
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#142D4E]">
                  {isVerified ? "Facility verified" : "Verify your facility"}
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  {isVerified
                    ? "Your operating license is verified and the badge appears on your job postings."
                    : "Submit your operating license and TIN to display a verified badge on job postings."}
                </p>
              </div>
            </div>

            <Link
              to="/employer/verification"
              className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium transition ${
                isVerified
                  ? "border border-[#0F766E]/30 bg-white text-[#0F766E] hover:bg-[#0F766E]/5"
                  : "bg-[#0F766E] text-white hover:bg-[#0B5F59]"
              }`}
            >
              {isVerified ? "View verification" : "Manage verification"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        </div>
      )}

      <PasswordChangeForm className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" />
    </div>
  );
}
