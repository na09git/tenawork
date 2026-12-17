import { useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { changeCurrentUserPassword } from "@/services/authService.js";
import { getErrorMessage } from "@/services/apiClient.js";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 transition focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#0F766E]/10";

export default function PasswordChangeForm({ className = "" }) {
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: "", message: "" });

  function setField(field) {
    return (event) => {
      setStatus({ type: "", message: "" });
      setForm((previous) => ({ ...previous, [field]: event.target.value }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ type: "", message: "" });

    if (form.newPassword.length < 8) {
      setStatus({
        type: "error",
        message: "New password must be at least 8 characters.",
      });
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setStatus({
        type: "error",
        message: "New password and confirmation do not match.",
      });
      return;
    }

    setSaving(true);
    try {
      await changeCurrentUserPassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setStatus({ type: "success", message: "Password changed successfully." });
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error) || "Could not update password.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={className}>
      <div className="flex items-center gap-3 px-6 py-5 sm:px-8">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#142D4E]">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-[#142D4E]">
            Change Password
          </h2>
          <p className="text-xs text-slate-500">
            Use a strong password of at least 8 characters to keep your account
            secure.
          </p>
        </div>
      </div>

      <div className="space-y-5 px-6 pb-6 sm:px-8">
        {status.message && (
          <p
            role={status.type === "error" ? "alert" : "status"}
            className={`rounded-lg border p-3 text-sm font-medium ${
              status.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {status.message}
          </p>
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <PasswordField
            id="current-password"
            label="Current Password"
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={setField("currentPassword")}
          />
          <PasswordField
            id="new-password"
            label="New Password"
            autoComplete="new-password"
            value={form.newPassword}
            onChange={setField("newPassword")}
          />
          <PasswordField
            id="confirm-password"
            label="Confirm New Password"
            autoComplete="new-password"
            value={form.confirmPassword}
            onChange={setField("confirmPassword")}
          />
        </div>
      </div>

      <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#142D4E] px-5 text-sm font-medium text-white transition hover:bg-[#1E3F6B] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {saving ? "Updating..." : "Update Password"}
        </button>
      </div>
    </form>
  );
}

function PasswordField({ id, label, autoComplete, value, onChange }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        {label}
      </label>
      <input
        id={id}
        type="password"
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        required
        minLength={id === "new-password" ? 8 : undefined}
        className={INPUT_CLASS}
      />
    </div>
  );
}
