import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LicenseInspectDrawer from "@/features/admin/components/LicenseInspectDrawer.jsx";
import VerificationTable from "@/features/admin/components/VerificationTable.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import { useVerificationQueue } from "@/features/admin/hooks/useVerificationQueue.js";
import { useAuthStore } from "@/store/useAuthStore.js";

export default function VerificationsPage() {
  const [searchParams] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const { adminRole, hasPermission } = useAdminPermissions();

  const initialStatus = searchParams.get("status") || "open";
  const initialRole = searchParams.get("role") || "ALL";

  const {
    items,
    stats,
    reasonCodes,
    filters,
    setFilter,
    resetFilters,
    loading,
    error,
    actionKey,
    actionError,
    clearActionError,
    refresh,
    claimItem,
    releaseItem,
    reviewItem,
    runExpirySweep,
  } = useVerificationQueue({
    status: initialStatus,
    role: initialRole,
  });

  const [selectedKey, setSelectedKey] = useState(null);
  const [sweepMessage, setSweepMessage] = useState("");

  const canReview = hasPermission("verifications:review");
  const canViewDocuments = hasPermission("verifications:documents");
  const canForceRelease = adminRole === "super_admin";

  const selectedItem = selectedKey
    ? items.find((i) => `${i.role}-${i.profileId}` === selectedKey) || null
    : null;

  useEffect(() => {
    if (selectedKey && !selectedItem && !loading) {
      setSelectedKey(null);
    }
  }, [selectedKey, selectedItem, loading]);

  async function handleInspect(item) {
    setSelectedKey(`${item.role}-${item.profileId}`);
  }

  async function handleRunExpirySweep() {
    setSweepMessage("");
    const result = await runExpirySweep();
    if (result) {
      setSweepMessage(
        `Expiry sweep complete: ${result.expiredCount || 0} expired, ${
          result.expiringSoonNotifiedCount || 0
        } expiring-soon alerts sent.`,
      );
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0F766E]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Credential Compliance Workspace
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E]">
            Credential Verifications
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Claim submissions in oldest-first order, inspect signed license scans, and verify compliance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canReview && (
            <button
              type="button"
              disabled={Boolean(actionKey)}
              onClick={handleRunExpirySweep}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-white px-3.5 py-2 text-xs font-bold text-[#142D4E] transition hover:bg-[#F5F8FC] disabled:opacity-60"
            >
              <CalendarClock className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              {actionKey === "expiry-sweep" ? "Checking expiry..." : "Check expirations"}
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={refresh}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#142D4E] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh queue
          </button>
        </div>
      </header>

      {/* Queue SLA & Expiry summary strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E7EFF7] bg-white p-4">
          <p className="text-xs font-semibold text-slate-500">Showing items</p>
          <p className="mt-1 text-2xl font-extrabold text-[#142D4E]">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-[#E7EFF7] bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Clock className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
            Active in review
          </p>
          <p className="mt-1 text-2xl font-extrabold text-sky-800">{stats.inReview}</p>
        </div>
        <div className="rounded-xl border border-[#E7EFF7] bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
            SLA Breached (&gt;24h)
          </p>
          <p className="mt-1 text-2xl font-extrabold text-red-700">{stats.slaBreached}</p>
        </div>
        <div className="rounded-xl border border-[#E7EFF7] bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <CalendarClock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            Expiring / Expired
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-800">{stats.expiring}</p>
        </div>
      </div>

      {sweepMessage && (
        <div
          role="status"
          className="rounded-xl border border-[#18A999]/30 bg-[#DDF5F0] px-4 py-3 text-xs font-bold text-[#0F766E]"
        >
          {sweepMessage}
        </div>
      )}

      {actionError && (
        <ErrorBanner message={actionError} onRetry={clearActionError} />
      )}

      <VerificationTable
        items={items}
        filters={filters}
        onFilterChange={setFilter}
        onResetFilters={resetFilters}
        loading={loading}
        error={error}
        onRetry={refresh}
        onInspect={handleInspect}
        onClaim={claimItem}
        canReview={canReview}
        actionKey={actionKey}
        currentAdminId={user?.id}
      />

      <LicenseInspectDrawer
        item={selectedItem}
        reasonCodes={reasonCodes}
        canReview={canReview}
        canViewDocuments={canViewDocuments}
        canForceRelease={canForceRelease}
        currentAdminId={user?.id}
        actionKey={actionKey}
        onClose={() => setSelectedKey(null)}
        onClaim={claimItem}
        onRelease={releaseItem}
        onReview={reviewItem}
      />
    </div>
  );
}
