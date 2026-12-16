import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LicenseInspectDrawer from "@/features/admin/components/LicenseInspectDrawer.jsx";
import VerificationTable from "@/features/admin/components/VerificationTable.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import { useVerificationQueue } from "@/features/admin/hooks/useVerificationQueue.js";
import { useAuthStore } from "@/store/useAuthStore.js";

const EASE = [0.22, 1, 0.36, 1];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.07 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
};

// Banners open and close their own space, so content below slides instead of jumping.
// marginTop matches the parent's space-y-6 (24px).
const bannerMotion = {
  initial: { height: 0, opacity: 0, marginTop: 0 },
  animate: { height: "auto", opacity: 1, marginTop: 24 },
  exit: { height: 0, opacity: 0, marginTop: 0 },
  transition: { duration: 0.28, ease: EASE },
};

// Counts from the previous number to the new one.
function AnimatedStatValue({ value = 0, className }) {
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const rounded = useTransform(count, (v) => Math.round(v));

  useEffect(() => {
    const controls = animate(count, Number(value) || 0, {
      duration: reduceMotion ? 0 : 0.6,
      ease: EASE,
    });
    return () => controls.stop();
  }, [count, value, reduceMotion]);

  return <motion.p className={`tabular-nums ${className}`}>{rounded}</motion.p>;
}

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

  const statCards = [
    {
      label: "Showing items",
      value: stats.total,
      valueClass: "text-[#0F766E]",
      icon: null,
      highlight: false,
    },
    {
      label: "Active in review",
      value: stats.inReview,
      valueClass: "text-sky-800",
      icon: <Clock className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />,
      highlight: false,
    },
    {
      label: "SLA Breached (>24h)",
      value: stats.slaBreached,
      valueClass: "text-red-700",
      icon: (
        // Pulses three times to draw the eye, then rests.
        <motion.span
          key={stats.slaBreached}
          animate={
            stats.slaBreached > 0 ? { scale: [1, 1.25, 1] } : { scale: 1 }
          }
          transition={{ duration: 0.6, repeat: 2, delay: 0.5 }}
          className="inline-flex"
        >
          <AlertTriangle
            className="h-3.5 w-3.5 text-red-600"
            aria-hidden="true"
          />
        </motion.span>
      ),
      highlight: stats.slaBreached > 0,
    },
    {
      label: "Expiring / Expired",
      value: stats.expiring,
      valueClass: "text-amber-800",
      icon: (
        <CalendarClock
          className="h-3.5 w-3.5 text-amber-700"
          aria-hidden="true"
        />
      ),
      highlight: false,
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        <motion.header
          variants={itemVariants}
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0F766E]">
              <ShieldCheck
                className="h-4 w-4 text-[#0dbeaf]"
                aria-hidden="true"
              />
              Credential Compliance Workspace
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E]">
              Credential Verifications
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Claim submissions in oldest-first order, inspect signed license
              scans, and verify compliance.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canReview && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={Boolean(actionKey)}
                onClick={handleRunExpirySweep}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0dbeaf]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0F766E] transition-colors hover:bg-[#DDF5F0]/50 disabled:opacity-60"
              >
                <CalendarClock
                  className="h-3.5 w-3.5 text-[#0dbeaf]"
                  aria-hidden="true"
                />
                {actionKey === "expiry-sweep"
                  ? "Checking expiry..."
                  : "Check expirations"}
              </motion.button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={loading}
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-lg !bg-[#0dbeaf] !bg-none px-3.5 py-2 text-xs font-bold !text-white transition-colors hover:!bg-[#14d3c3] focus:!bg-[#0dbeaf] active:!bg-[#0dbeaf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] disabled:!bg-[#0dbeaf]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`}
                aria-hidden="true"
              />
              Refresh queue
            </motion.button>
          </div>
        </motion.header>

        {/* Queue SLA & Expiry summary strip */}
        <motion.div
          variants={itemVariants}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {statCards.map((card) => (
            <div
              key={card.label}
              className={`rounded-xl border bg-white p-4 shadow-2xs transition-colors duration-300 ${
                card.highlight
                  ? "border-red-200 ring-1 ring-red-100"
                  : "border-[#E7EFF7]"
              }`}
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                {card.icon}
                {card.label}
              </p>
              <AnimatedStatValue
                value={card.value}
                className={`mt-1 text-2xl font-extrabold ${card.valueClass}`}
              />
            </div>
          ))}
        </motion.div>

        <AnimatePresence initial={false}>
          {sweepMessage && (
            <motion.div
              key="sweep-notice"
              role="status"
              {...bannerMotion}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#0dbeaf]/30 bg-[#DDF5F0] px-4 py-3 text-xs font-bold text-[#0F766E]">
                <span>{sweepMessage}</span>
                <button
                  type="button"
                  onClick={() => setSweepMessage("")}
                  aria-label="Dismiss expiry sweep notice"
                  className="rounded p-1 transition hover:bg-white/60"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {actionError && (
            <motion.div
              key="action-error"
              {...bannerMotion}
              className="overflow-hidden"
            >
              <ErrorBanner message={actionError} onRetry={clearActionError} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* The table stays mounted and dims while loading, so tab changes don't flash. */}
        <motion.div variants={itemVariants}>
          <motion.div
            animate={{ opacity: loading ? 0.55 : 1 }}
            // Waits 250ms before dimming, so quick searches never flicker.
            transition={{ duration: 0.25, delay: loading ? 0.25 : 0 }}
            aria-busy={loading}
          >
            <VerificationTable
              items={items}
              filters={filters}
              onFilterChange={setFilter}
              onResetFilters={resetFilters}
              // Keep current rows on screen while new results load.
              loading={loading && items.length === 0}
              error={error}
              onRetry={refresh}
              onInspect={handleInspect}
              onClaim={claimItem}
              canReview={canReview}
              actionKey={actionKey}
              currentAdminId={user?.id}
            />
          </motion.div>
        </motion.div>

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
      </motion.div>
    </MotionConfig>
  );
}
