import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { getEmployeeProfile } from "@/services/employeeService";
import api, { getErrorMessage } from "@/services/apiClient";
import { updateCurrentUser } from "@/services/authService";
import { useAuthStore } from "@/store/useAuthStore";
import { resolveProfilePhotoUrl } from "@/utils/profilePhoto.js";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB

function PreferenceItem({ label, children }) {
    return (
        <div>
            <span className="block text-xs text-slate-400">{label}</span>
            <div className="mt-0.5 text-slate-800">{children}</div>
        </div>
    );
}

function ChipList({ items }) {
    if (!Array.isArray(items) || items.length === 0) {
        return <span className="text-slate-500">None specified</span>;
    }
    return (
        <div className="flex flex-wrap gap-1.5">
            {items.map((item) => (
                <span
                    key={item}
                    className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800"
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
            className={`p-3 rounded-lg text-sm font-medium ${status.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
        >
            {status.message}
        </div>
    );
}

export default function ProProfile({ preferencesEditPath = "/pro/preferences" }) {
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

    // Password settings form
    const [passwordForm, setPasswordForm] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
    });
    const [savingPassword, setSavingPassword] = useState(false);
    const [passwordStatus, setPasswordStatus] = useState({ type: "", message: "" });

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
                const formData = new FormData();
                formData.append("full_name", accountForm.full_name);
                formData.append("email", accountForm.email);
                formData.append("photo", avatarFile);
                updatedUser = await updateCurrentUser(formData);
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
                    : resolveProfilePhotoUrl(savedPhoto, updatedUser?.updated_at) ??
                      avatarPreview;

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

    const handlePasswordSave = async (e) => {
        e.preventDefault();
        setPasswordStatus({ type: "", message: "" });

        if (passwordForm.newPassword.length < 6) {
            return setPasswordStatus({
                type: "error",
                message: "New password must be at least 6 characters.",
            });
        }

        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            return setPasswordStatus({
                type: "error",
                message: "New password and confirmation do not match.",
            });
        }

        setSavingPassword(true);
        try {
            await api.put("/auth/change-password", {
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword,
            });

            setPasswordForm({
                currentPassword: "",
                newPassword: "",
                confirmPassword: "",
            });
            setPasswordStatus({
                type: "success",
                message: "Password changed successfully.",
            });
        } catch (err) {
            setPasswordStatus({
                type: "error",
                message: getErrorMessage(err) || "Could not update password.",
            });
        } finally {
            setSavingPassword(false);
        }
    };

    const initials = (user?.full_name || user?.email || "HP")
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

    const hasSalary = savedPreferences?.salary_min || savedPreferences?.salary_max;

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-6">
            {/* Page Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Profile & Settings</h1>
                <p className="text-sm text-slate-500">
                    Manage your account info, security settings, and review your saved AI matching preferences.
                </p>
            </div>

            {/* 1. Account Settings & Profile Photo */}
            <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
                <h2 className="text-lg font-semibold text-slate-900">Account Information</h2>

                <StatusMessage status={accountStatus} />

                <form onSubmit={handleAccountSave} className="space-y-5">
                    {/* Avatar Upload Row */}
                    <div className="flex items-center gap-4">
                        {avatarPreview ? (
                            <img
                                src={avatarPreview}
                                alt="Profile"
                                className="w-16 h-16 rounded-full object-cover border border-slate-200"
                            />
                        ) : (
                            <div className="w-16 h-16 rounded-full bg-teal-100 text-teal-800 font-bold flex items-center justify-center text-lg">
                                {initials}
                            </div>
                        )}

                        <div>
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
                                className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
                            >
                                Change Photo
                            </button>
                            <p className="text-xs text-slate-400 mt-1">JPG, PNG, or WebP. Max 2MB.</p>
                        </div>
                    </div>

                    {/* Name & Email Inputs */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label
                                htmlFor="account-full-name"
                                className="block text-sm font-medium text-slate-700 mb-1"
                            >
                                Full Name
                            </label>
                            <input
                                id="account-full-name"
                                type="text"
                                value={accountForm.full_name}
                                onChange={(e) =>
                                    setAccountForm((prev) => ({ ...prev, full_name: e.target.value }))
                                }
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="account-email"
                                className="block text-sm font-medium text-slate-700 mb-1"
                            >
                                Email Address
                            </label>
                            <input
                                id="account-email"
                                type="email"
                                value={accountForm.email}
                                onChange={(e) =>
                                    setAccountForm((prev) => ({ ...prev, email: e.target.value }))
                                }
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={savingAccount}
                            className="px-5 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50"
                        >
                            {savingAccount ? "Saving..." : "Save Account Changes"}
                        </button>
                    </div>
                </form>
            </section>

            {/* 2. Saved AI Matching Preferences (Read-Only from DB) */}
            <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">
                            Saved Matching Preferences
                        </h2>
                        <p className="text-xs text-slate-500">
                            Your AI job recommendations are currently ranked using these saved criteria.
                        </p>
                    </div>

                    <Link
                        to={preferencesEditPath}
                        className="shrink-0 px-3.5 py-1.5 rounded-lg border border-teal-600 text-teal-700 text-xs font-medium hover:bg-teal-50"
                    >
                        Edit Preferences
                    </Link>
                </div>

                {loadingPrefs ? (
                    <p className="text-sm text-slate-400">Loading saved preferences...</p>
                ) : !savedPreferences ? (
                    <p className="text-sm text-slate-500">
                        No preferences saved yet.{" "}
                        <Link to={preferencesEditPath} className="text-teal-600 underline">
                            Set up your preferences
                        </Link>
                    </p>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2 text-sm">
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
            </section>

            {/* Credential Verification shortcut */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E7EFF7] bg-white p-5">
                <div>
                    <h2 className="text-base font-bold text-[#142D4E]">
                        Credential &amp; License Verification
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-500">
                        Verify your email and upload your EFDA or Regional Health Bureau practicing license to earn a Verified badge.
                    </p>
                </div>
                <Link
                    to="/pro/verification"
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#18A999] px-4 text-sm font-bold text-white transition hover:bg-[#0F8F82]"
                >
                    Manage Verification
                </Link>
            </section>

            {/* 3. Security / Password Settings */}
            <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
                <h2 className="text-lg font-semibold text-slate-900">Change Password</h2>

                <StatusMessage status={passwordStatus} />

                <form onSubmit={handlePasswordSave} className="space-y-4">
                    <div>
                        <label
                            htmlFor="current-password"
                            className="block text-sm font-medium text-slate-700 mb-1"
                        >
                            Current Password
                        </label>
                        <input
                            id="current-password"
                            type="password"
                            autoComplete="current-password"
                            value={passwordForm.currentPassword}
                            onChange={(e) =>
                                setPasswordForm((prev) => ({
                                    ...prev,
                                    currentPassword: e.target.value,
                                }))
                            }
                            required
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label
                                htmlFor="new-password"
                                className="block text-sm font-medium text-slate-700 mb-1"
                            >
                                New Password
                            </label>
                            <input
                                id="new-password"
                                type="password"
                                autoComplete="new-password"
                                value={passwordForm.newPassword}
                                onChange={(e) =>
                                    setPasswordForm((prev) => ({
                                        ...prev,
                                        newPassword: e.target.value,
                                    }))
                                }
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="confirm-password"
                                className="block text-sm font-medium text-slate-700 mb-1"
                            >
                                Confirm New Password
                            </label>
                            <input
                                id="confirm-password"
                                type="password"
                                autoComplete="new-password"
                                value={passwordForm.confirmPassword}
                                onChange={(e) =>
                                    setPasswordForm((prev) => ({
                                        ...prev,
                                        confirmPassword: e.target.value,
                                    }))
                                }
                                required
                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={savingPassword}
                            className="px-5 py-2 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50"
                        >
                            {savingPassword ? "Updating..." : "Update Password"}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}
