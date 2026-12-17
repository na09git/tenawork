import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
} from "lucide-react";
import { getEmployeeProfile } from "@/services/employeeService";
import { getErrorMessage } from "@/services/apiClient";
import PasswordChangeForm from "@/features/auth/components/PasswordChangeForm.jsx";
import {
    updateCurrentUser,
    uploadCurrentUserPhoto,
} from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";
import { resolveProfilePhotoUrl } from "@/utils/profilePhoto.js";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F766E]/10 disabled:cursor-not-allowed disabled:opacity-60";

function PreferenceItem({ label, children }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
      <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </span>
      <div className="mt-1 text-sm font-medium text-slate-800">{children}</div>
    </div>
  );
}

function ChipList({ items }) {
  if (!Array.isArray(items) || items.length === 0) {
    return <span className="text-slate-400">None specified</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span
          key={item}
          className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-inset ring-teal-600/15"
        >
          {item}
        </span>
      ))}
    </div>
  );
}

function StatusMessage({ status }) {
  if (!status.message) return null;
  return (
    <div
      role={status.type === "error" ? "alert" : "status"}
      className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
        status.type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {status.type === "success" && (
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-emerald-600"
          aria-hidden="true"
        />
      )}
      <span>{status.message}</span>
    </div>
  );
}

export default function ProProfile({
  preferencesEditPath = "/pro/preferences",
}) {
  const { user, updateUser } = useAuthStore();
  const fileInputRef = useRef(null);

  const [savedPreferences, setSavedPreferences] = useState(null);
  const [loadingPrefs, setLoadingPrefs] = useState(true);

  // Account settings form
  const [accountForm, setAccountForm] = useState({
    full_name: user?.full_name || "",
    email: user?.email || "",
  });
  const [avatarPreview, setAvatarPreview] = useState(
    resolveProfilePhotoUrl(user?.photo, user?.updated_at),
  );
  const [avatarFile, setAvatarFile] = useState(null);
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountStatus, setAccountStatus] = useState({ type: "", message: "" });

  // Fetch saved preferences from database (read-only display)
  useEffect(() => {
    let isMounted = true;
    setLoadingPrefs(true);

    getEmployeeProfile()
      .then((data) => {
        if (isMounted) setSavedPreferences(data);
      })
      .catch(() => {
        if (isMounted) setSavedPreferences(null);
      })
      .finally(() => {
        if (isMounted) setLoadingPrefs(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_AVATAR_BYTES) {
      setAccountStatus({
        type: "error",
        message: "Photo is too large. Choose an image under 2MB.",
      });
      e.target.value = "";
      return;
    }

    setAccountStatus({ type: "", message: "" });
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleAccountSave = async (e) => {
    e.preventDefault();
    setSavingAccount(true);
    setAccountStatus({ type: "", message: "" });

    try {
      let updatedUser;

      // If a new photo was selected, send FormData; otherwise send JSON
      if (avatarFile) {
                updatedUser = await uploadCurrentUserPhoto(avatarFile, accountForm);
      } else {
        updatedUser = await updateCurrentUser({
          full_name: accountForm.full_name,
          email: accountForm.email,
        });
      }

      const savedPhoto = updatedUser?.photo;
      if (avatarFile && !savedPhoto) {
        throw new Error("The server did not return the saved profile photo.");
      }
      const nextPhoto =
        avatarFile && savedPhoto
          ? resolveProfilePhotoUrl(savedPhoto, Date.now())
          : (resolveProfilePhotoUrl(savedPhoto, updatedUser?.updated_at) ??
            avatarPreview);

      setAvatarPreview(nextPhoto);

      updateUser({
        full_name: updatedUser?.full_name ?? accountForm.full_name,
        email: updatedUser?.email ?? accountForm.email,
        photo: nextPhoto,
      });

      setAvatarFile(null);
      setAccountStatus({
        type: "success",
        message: "Account details updated successfully.",
      });
    } catch (err) {
      setAccountStatus({
        type: "error",
        message: getErrorMessage(err) || "Failed to update account details.",
      });
    } finally {
      setSavingAccount(false);
    }
  };

  const displayName =
    accountForm.full_name.trim() ||
    user?.full_name ||
    "Healthcare Professional";
  const initials = (user?.full_name || user?.email || "HP")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const hasSalary =
    savedPreferences?.salary_min || savedPreferences?.salary_max;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Centered Identity Header with Integrated Photo Upload */}
      <header className="flex flex-col items-center text-center">
        <div className="relative">
          {avatarPreview ? (
            <img
              src={avatarPreview}
              alt="Profile"
              className="h-28 w-28 rounded-full object-cover shadow-lg ring-4 ring-white sm:h-32 sm:w-32"
            />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-[#142D4E] to-[#0F766E] text-3xl font-bold tracking-tight text-white shadow-lg ring-4 ring-white sm:h-32 sm:w-32 sm:text-4xl">
              {initials}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handlePhotoSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Change profile photo"
            aria-label="Change profile photo"
            className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#142D4E] text-white shadow-md transition hover:bg-[#0F766E]"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#142D4E] sm:text-3xl">
          {displayName}
        </h1>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
            <Mail className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            {accountForm.email || user?.email}
          </span>
          {savedPreferences?.profession && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
              <Stethoscope
                className="h-3.5 w-3.5 text-[#0F766E]"
                aria-hidden="true"
              />
              {savedPreferences.profession}
            </span>
          )}
          {savedPreferences?.location && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
              <MapPin
                className="h-3.5 w-3.5 text-[#0F766E]"
                aria-hidden="true"
              />
              {savedPreferences.location}
            </span>
          )}
        </div>

        <p className="mt-2 text-xs text-slate-400">
          Click the camera icon to upload JPG, PNG, or WebP (max 2MB).
          {avatarFile && (
            <span className="ml-1.5 font-medium text-amber-600">
              New photo ready — click Save below.
            </span>
          )}
        </p>
      </header>

      {/* Unified Single Card (All 4 Sections Combined Without Gaps) */}
      <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* 1. Account Information */}
        <form onSubmit={handleAccountSave}>
          <div className="flex items-center gap-3 px-6 py-5 sm:px-8">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#142D4E]">
              <User className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#142D4E]">
                Account Information
              </h2>
              <p className="text-xs text-slate-500">
                Update your name, email address, and profile photo.
              </p>
            </div>
          </div>

          <div className="space-y-5 px-6 pb-6 sm:px-8">
            <StatusMessage status={accountStatus} />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="account-full-name"
                  className="block text-sm font-medium text-slate-900"
                >
                  Full Name
                </label>
                <input
                  id="account-full-name"
                  type="text"
                  value={accountForm.full_name}
                  onChange={(e) =>
                    setAccountForm((prev) => ({
                      ...prev,
                      full_name: e.target.value,
                    }))
                  }
                  required
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="account-email"
                  className="block text-sm font-medium text-slate-900"
                >
                  Email Address
                </label>
                <input
                  id="account-email"
                  type="email"
                  value={accountForm.email}
                  onChange={(e) =>
                    setAccountForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                  required
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
            <button
              type="submit"
              disabled={savingAccount}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#142D4E] px-5 text-sm font-medium text-white transition hover:bg-[#1E3F6B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingAccount && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {savingAccount ? "Saving..." : "Save Account Changes"}
            </button>
          </div>
        </form>

        {/* 2. Credential Verification Strip */}
        <section className="flex flex-col items-start justify-between gap-4 bg-[#F0FDFA] p-6 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-start gap-4 sm:items-center">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#142D4E]">
                Credential & License Verification
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Verify your email and upload your EFDA or Regional Health Bureau
                practicing license to earn a Verified badge.
              </p>
            </div>
          </div>
          <Link
            to="/pro/verification"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-medium text-white transition hover:bg-[#0B5F59]"
          >
            Manage Verification
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>

        {/* 3. Saved AI Matching Preferences (Read-Only from DB) */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 sm:px-8">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#142D4E]">
                  Saved Matching Preferences
                </h2>
                <p className="text-xs text-slate-500">
                  Your AI job recommendations are ranked using these saved
                  criteria.
                </p>
              </div>
            </div>

            <Link
              to={preferencesEditPath}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#0F766E]/30 bg-white px-4 text-xs font-semibold text-[#0F766E] transition hover:bg-teal-50"
            >
              Edit Preferences
            </Link>
          </div>

          <div className="px-6 pb-6 sm:px-8">
            {loadingPrefs ? (
              <p className="text-sm text-slate-400">
                Loading saved preferences...
              </p>
            ) : !savedPreferences ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-500">
                No preferences saved yet.{" "}
                <Link
                  to={preferencesEditPath}
                  className="font-semibold text-[#0F766E] underline underline-offset-2"
                >
                  Set up your preferences
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <PreferenceItem label="Profession">
                  {savedPreferences.profession || "Not set"}
                </PreferenceItem>

                <PreferenceItem label="Clinical Specialty">
                  {savedPreferences.clinical_specialty || "Not set"}
                </PreferenceItem>

                <PreferenceItem label="Preferred Location">
                  {savedPreferences.location || "Not set"}
                </PreferenceItem>

                <PreferenceItem label="Work Type & Mode">
                  {[savedPreferences.work_type, savedPreferences.work_mode]
                    .filter(Boolean)
                    .join(" · ") || "Not set"}
                </PreferenceItem>

                <PreferenceItem label="Institution Type">
                  {savedPreferences.institution_type || "Not set"}
                </PreferenceItem>

                <PreferenceItem label="Expected Salary (ETB)">
                  {hasSalary
                    ? `${savedPreferences.salary_min || 0} – ${savedPreferences.salary_max || "Open"}`
                    : "Not set"}
                </PreferenceItem>

                <PreferenceItem label="Languages">
                  <ChipList items={savedPreferences.languages} />
                </PreferenceItem>

                <PreferenceItem label="Health Priorities">
                  <ChipList items={savedPreferences.health_priorities} />
                </PreferenceItem>
              </div>
            )}
          </div>
        </section>

        {/* 4. Security / Password Settings */}
        <PasswordChangeForm />
      </div>
    </div>
  );
}
