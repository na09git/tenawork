import { useState } from "react";
import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getErrorMessage } from "@/services/apiClient.js";
import { signIn, signUp } from "@/services/authService.js";

export default function AuthModal({
  open,
  onClose,
  mode: initialMode = "login",
  defaultRole = "EMPLOYEE",
}) {
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState(defaultRole);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  if (!open) return null;

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const session =
        mode === "register"
          ? await signUp({
              email: form.get("email"),
              password: form.get("password"),
              role,
            })
          : await signIn({
              email: form.get("email"),
              password: form.get("password"),
            });
      onClose?.();
      navigate(session?.user?.role === "EMPLOYER" ? "/matches" : "/jobs");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-brand-navy/55 p-4"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose?.()
      }
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <X size={19} />
        </button>
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-teal-700">
          TenaWork account
        </p>
        <h2
          id="auth-title"
          className="mt-2 text-2xl font-extrabold text-brand-navy"
        >
          {mode === "register" ? "Create your account" : "Welcome back"}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {mode === "register"
            ? "Join healthcare professionals and employers finding the right fit."
            : "Sign in to continue to your TenaWork workspace."}
        </p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          {mode === "register" && (
            <label className="block text-sm font-bold text-brand-navy">
              I am joining as
              <select
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 font-medium"
              >
                <option value="EMPLOYEE">Healthcare professional</option>
                <option value="EMPLOYER">Healthcare employer</option>
              </select>
            </label>
          )}
          <label className="block text-sm font-bold text-brand-navy">
            Email address
            <input
              required
              autoComplete="email"
              name="email"
              type="email"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3 font-medium outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100"
              placeholder="you@example.com"
            />
          </label>
          <label className="block text-sm font-bold text-brand-navy">
            Password
            <input
              required
              minLength={6}
              autoComplete={
                mode === "register" ? "new-password" : "current-password"
              }
              name="password"
              type="password"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 px-3 font-medium outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100"
              placeholder="At least 6 characters"
            />
          </label>
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800"
            >
              {error}
            </p>
          )}
          <button
            disabled={busy}
            className="h-12 w-full rounded-lg bg-brand-navy font-extrabold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {busy
              ? "Please wait…"
              : mode === "register"
                ? "Create account"
                : "Sign in"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-600">
          {mode === "register"
            ? "Already have an account?"
            : "New to TenaWork?"}
          <button
            onClick={() => {
              setError("");
              setMode(mode === "register" ? "login" : "register");
            }}
            className="ml-1 font-extrabold text-teal-800 underline-offset-2 hover:underline"
          >
            {mode === "register" ? "Sign in" : "Create account"}
          </button>
        </p>
      </section>
    </div>
  );
}
