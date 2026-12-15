import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { getSafeInternalPath } from "@/utils/safeRedirect";
import { useAuth } from "../hooks/useAuth";

const INPUT =
  "h-12 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-3 text-sm text-[#243247] placeholder:text-slate-400 transition duration-200 hover:border-slate-400 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15 disabled:bg-[#F5F8FC]";
const ICON =
  "pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400";
const LINK = "font-semibold text-[#0F766E] hover:underline";

export default function LoginForm() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, error } = useAuth();
  const safeNext = getSafeInternalPath(params.get("next"), "");
  const registerTo = safeNext
    ? `/register?role=EMPLOYEE&next=${encodeURIComponent(safeNext)}`
    : "/register";
  const forgotPasswordTo = safeNext
    ? `/forgot-password?next=${encodeURIComponent(safeNext)}`
    : "/forgot-password";

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isLoading) return;
    login(email.trim(), password);
  };

  return (
    <>
      <style>{`
        @keyframes lf-up { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
        .lf-up { animation: lf-up .5s cubic-bezier(.22,1,.36,1) both; }
        @media (prefers-reduced-motion: reduce) { .lf-up { animation: none; } }
      `}</style>

      <div className="text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E]">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Sign in to your TenaWork account
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        {error && (
          <div
            key={error}
            role="alert"
            className="lf-up flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-sm font-semibold text-[#142D4E]"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className={ICON} />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              disabled={isLoading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="doctor@hospital.com"
              className={INPUT}
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="text-sm font-semibold text-[#142D4E]"
            >
              Password
            </label>
            <Link to={forgotPasswordTo} className={`text-xs ${LINK}`}>
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className={ICON} />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={isLoading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={`${INPUT} !pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((show) => !show)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-500 hover:text-[#142D4E]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] text-sm font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[#142D4E] hover:shadow-lg active:translate-y-0 motion-reduce:transform-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#142D4E] disabled:pointer-events-none disabled:opacity-60"
        >
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          {isLoading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <div className="mt-6 space-y-2 border-t border-[#E7EFF7] pt-6 text-center text-sm text-slate-500">
        <p>
          New to TenaWork?{" "}
          <Link to={registerTo} className={LINK}>
            Create an account
          </Link>
        </p>
        <p className="text-xs">
          Need assistance?{" "}
          <Link to="/help" className={LINK}>
            Help &amp; FAQ
          </Link>
        </p>
      </div>
    </>
  );
}
