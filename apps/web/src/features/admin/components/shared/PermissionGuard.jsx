import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { useAdminPermissions } from "../../hooks/useAdminPermissions.js";

export default function PermissionGuard({
  permission = null,
  anyOf = null,
  mode = "inline",
  fallback = null,
  children,
}) {
  const { loaded, loading, error, hasPermission, hasAnyPermission, refresh } =
    useAdminPermissions();

  const allowed = Array.isArray(anyOf)
    ? hasAnyPermission(anyOf)
    : permission
      ? hasPermission(permission)
      : true;

  if (mode === "route") {
    if (loading || !loaded) {
      if (error) {
        return <ErrorBanner message={error} onRetry={refresh} />;
      }
      return <LoadingSkeleton count={3} />;
    }

    if (!allowed) {
      return (
        <div
          role="alert"
          className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-[#142D4E]">
            Permission required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your assigned admin role does not include access to this console section. Contact a Super Admin if you need elevated permissions.
          </p>
          <Link
            to="/admin"
            className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-[#142D4E] px-5 text-xs font-bold text-white transition hover:bg-[#0F766E]"
          >
            Back to console
          </Link>
        </div>
      );
    }

    return children;
  }

  if (!loaded && loading) return fallback;
  return allowed ? children : fallback;
}
