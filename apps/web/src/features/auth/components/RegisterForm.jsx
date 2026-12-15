import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Loader2,
  Stethoscope,
} from "lucide-react";
import { getSafeInternalPath } from "@/utils/safeRedirect";
import { useAuth } from "../hooks/useAuth";

const ROLES = [
  { value: "EMPLOYEE", label: "Professional", icon: Stethoscope },
  { value: "EMPLOYER", label: "Organization", icon: Building2 },
];
const INPUT =
  "h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-[#243247] placeholder:text-slate-400 transition duration-200 hover:border-slate-400 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:bg-[#F5F8FC]";
const LINK = "font-semibold text-[#0F766E] hover:underline";

export default function RegisterForm() {
  const [params] = useSearchParams();
  const [role, setRole] = useState(
    params.get("role") === "EMPLOYER" ? "EMPLOYER" : "EMPLOYEE",
  );
  const [values, setValues] = useState({
    full_name: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState("");
  const { register, isLoading, error } = useAuth();

  const isEmployer = role === "EMPLOYER";
  const message = localError || error;
  const { password, confirm } = values;

  // A simple guide for the user, not a security check
  const strength = [
    password.length >= 8,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  const fields = [
    {
      id: "full_name",
      label: isEmployer ? "Organization name" : "Full name",
      type: "text",
      autoComplete: isEmployer ? "organization" : "name",
      placeholder: isEmployer ? "Birhan Medical Center" : "Selam Tesfaye",
      maxLength: 100,
      wide: true,
    },
    {
      id: "email",
      label: isEmployer ? "Work email" : "Email address",
      type: "email",
      autoComplete: "email",
      placeholder: "you@example.com",
      maxLength: 254,
      wide: true,
    },
    {
      id: "password",
      label: "Password",
      type: showPassword ? "text" : "password",
      autoComplete: "new-password",
      placeholder: "At least 8 characters",
    },
    {
      id: "confirm",
      label: "Confirm password",
      type: showPassword ? "text" : "password",
      autoComplete: "new-password",
      placeholder: "Repeat password",
    },
  ];

  function handleChange(e) {
    setLocalError("");
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
  }

  function validate() {
    if (!values.full_name.trim())
      return isEmployer
        ? "Please enter an organization name."
        : "Please enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim()))
      return "Please enter a valid email address.";
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (password !== confirm) return "Passwords do not match.";
    if (!agreed)
      return "Please agree to the Terms of Service and Privacy Policy.";
    return "";
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (isLoading) return;
    const problem = validate();
    if (problem) return setLocalError(problem);
    // Never log form values: they contain the password
    register({
      full_name: values.full_name.trim(),
      email: values.email.trim(),
      password,
      role,
    });
  }

  const safeNext = getSafeInternalPath(params.get("next"), "");
  const loginTo = safeNext
    ? `/login?next=${encodeURIComponent(safeNext)}`
    : "/login";

  return (
    <>
      <style>{`
        @keyframes rf-up { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
        .rf-up { animation: rf-up .5s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .rf-up { animation: none; } }
      `}</style>

      <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E]">
        Create your account
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Join TenaWork in a few steps
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <fieldset className="relative grid grid-cols-2 rounded-xl bg-[#F5F8FC] p-1">
          <legend className="sr-only">Account type</legend>
          {/* Sliding highlight */}
          <span
            aria-hidden="true"
            className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${isEmployer ? "translate-x-full" : "translate-x-0"}`}
          />
          {ROLES.map(({ value, label, icon: Icon }) => (
            <label
              key={value}
              className={`relative flex cursor-pointer items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors focus-within:ring-2 focus-within:ring-[#18A999] ${role === value ? "text-[#142D4E]" : "text-slate-500"}`}
            >
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => {
                  setRole(value);
                  setLocalError("");
                }}
                className="sr-only"
              />
              <Icon className="h-4 w-4" />
              {label}
            </label>
          ))}
        </fieldset>

        {message && (
          <div
            key={message}
            role="alert"
            className="rf-up flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {message}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(({ id, label, wide, ...input }) => (
            <div key={id} className={wide ? "sm:col-span-2" : ""}>
              <label
                htmlFor={`register-${id}`}
                className="mb-1.5 block text-sm font-semibold text-[#142D4E]"
              >
                {label}
              </label>
              <input
                id={`register-${id}`}
                name={id}
                required
                disabled={isLoading}
                value={values[id]}
                onChange={handleChange}
                className={INPUT}
                {...input}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4">
          <div aria-hidden="true" className="flex flex-1 gap-1">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${strength >= step ? (strength < 3 ? "bg-amber-400" : "bg-[#18A999]") : "bg-[#E7EFF7]"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className={`flex items-center gap-1.5 text-xs ${LINK}`}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        <div className="flex items-start gap-2.5 text-sm text-slate-600">
          <input
            id="register-agreed"
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              setAgreed(e.target.checked);
              setLocalError("");
            }}
            className="mt-1 accent-[#0F766E]"
          />
          <span>
            <label htmlFor="register-agreed" className="cursor-pointer">
              I agree to the{" "}
            </label>
            <Link to="/terms" className={LINK}>
              Terms of Service
            </Link>{" "}
            <label htmlFor="register-agreed" className="cursor-pointer">
              and{" "}
            </label>
            <Link to="/privacy" className={LINK}>
              Privacy Policy
            </Link>
            .
          </span>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] text-sm font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#142D4E] hover:shadow-lg active:translate-y-0 disabled:pointer-events-none disabled:opacity-60 motion-reduce:transform-none"
        >
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          {isLoading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <div className="mt-6 space-y-2 border-t border-[#E7EFF7] pt-5 text-center text-sm text-slate-500">
        <p>
          Already have an account?{" "}
          <Link to={loginTo} className={LINK}>
            Sign in
          </Link>
        </p>
        <p className="text-xs">
          Questions about onboarding or verification?{" "}
          <Link to="/help" className={LINK}>
            Help &amp; FAQ
          </Link>
        </p>
      </div>
    </>
  );
}
