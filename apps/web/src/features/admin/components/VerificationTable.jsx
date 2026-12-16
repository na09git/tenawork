import { motion } from "framer-motion";
import {
  AlertTriangle,
  Building2,
  Clock,
  Eye,
  Lock,
  Search,
  Stethoscope,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";

export const QUEUE_STATUS_TABS = [
  { value: "open", label: "Open queue" },
  { value: "submitted", label: "Submitted" },
  { value: "in_review", label: "In review" },
  { value: "needs_more_info", label: "Needs info" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "expired", label: "Expired" },
  { value: "all", label: "All" },
];

export const STATUS_BADGES = {
  submitted: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  in_review: "bg-sky-50 text-sky-800 ring-1 ring-sky-200",
  approved: "bg-[#DDF5F0] text-[#0F766E] ring-1 ring-[#18A999]/30",
  needs_more_info: "bg-amber-100 text-amber-900 ring-1 ring-amber-300",
  rejected: "bg-red-50 text-red-700 ring-1 ring-red-200",
  expired: "bg-rose-100 text-rose-800 ring-1 ring-rose-300",
  unverified: "bg-slate-100 text-slate-600",
};

const STATUS_LABELS = {
  submitted: "Submitted",
  in_review: "In review",
  approved: "Approved",
  needs_more_info: "Needs info",
  rejected: "Rejected",
  expired: "Expired",
  unverified: "Unverified",
};

// New rows fade in; rows that stay after a search don't move or flash.
const rowMotion = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.3, ease: "easeOut" },
};

export function formatSlaDuration(hours) {
  const numeric = Number(hours) || 0;
  if (numeric < 1) {
    return `${Math.max(1, Math.round(numeric * 60))}m`;
  }
  if (numeric < 48) {
    return `${numeric.toFixed(1)}h`;
  }
  return `${Math.floor(numeric / 24)}d ${Math.round(numeric % 24)}h`;
}

export default function VerificationTable({
  items = [],
  filters,
  onFilterChange,
  onResetFilters,
  loading = false,
  error = "",
  onRetry,
  onInspect,
  onClaim,
  canReview = false,
  actionKey = "",
  currentAdminId = null,
}) {
  const hasFilters =
    filters.role !== "ALL" ||
    Boolean(filters.licenseType) ||
    Boolean(filters.region) ||
    Boolean(filters.age) ||
    Boolean(filters.q);

  return (
    <div className="space-y-4">
      {/* Status tabs */}
      <div
        role="tablist"
        aria-label="Verification status filter"
        className="flex flex-wrap gap-1.5"
      >
        {QUEUE_STATUS_TABS.map((tab) => {
          const active = filters.status === tab.value;
          return (
            <button
              key={tab.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => onFilterChange("status", tab.value)}
              className={`relative rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                active
                  ? "border-transparent !bg-transparent !text-white"
                  : "border-[#E7EFF7] bg-white text-slate-600 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="status-tab-pill"
                  className="absolute -inset-px rounded-lg bg-[#0dbeaf]"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Attribute filter controls */}
      <div className="grid gap-3 rounded-xl border border-[#E7EFF7] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label
            htmlFor="verif-search"
            className="block text-xs font-semibold text-[#142D4E]"
          >
            Search applicant, email, license
          </label>
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3 py-2 transition focus-within:border-[#0dbeaf] focus-within:ring-2 focus-within:ring-[#0dbeaf]/20">
            <Search
              className="h-3.5 w-3.5 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="verif-search"
              type="search"
              value={filters.q}
              onChange={(e) => onFilterChange("q", e.target.value)}
              placeholder="Name, EFDA #, TIN..."
              className="w-full min-w-0 bg-transparent text-xs text-[#142D4E] placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="verif-role"
            className="block text-xs font-semibold text-[#142D4E]"
          >
            Account role
          </label>
          <select
            id="verif-role"
            value={filters.role}
            onChange={(e) => onFilterChange("role", e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#0dbeaf] focus:outline-none"
          >
            <option value="ALL">All accounts</option>
            <option value="EMPLOYEE">Professionals</option>
            <option value="EMPLOYER">Healthcare facilities</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="verif-license-type"
            className="block text-xs font-semibold text-[#142D4E]"
          >
            License / Facility type
          </label>
          <input
            id="verif-license-type"
            type="text"
            value={filters.licenseType}
            onChange={(e) => onFilterChange("licenseType", e.target.value)}
            placeholder="e.g. Nurse, Physician, Hospital"
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] placeholder:text-slate-400 focus:border-[#0dbeaf] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="verif-region"
            className="block text-xs font-semibold text-[#142D4E]"
          >
            Region / City
          </label>
          <input
            id="verif-region"
            type="text"
            value={filters.region}
            onChange={(e) => onFilterChange("region", e.target.value)}
            placeholder="e.g. Addis Ababa"
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] placeholder:text-slate-400 focus:border-[#0dbeaf] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="verif-age"
            className="block text-xs font-semibold text-[#142D4E]"
          >
            Queue age / Expiry
          </label>
          <div className="mt-1 flex items-center gap-2">
            <select
              id="verif-age"
              value={filters.age}
              onChange={(e) => onFilterChange("age", e.target.value)}
              className="w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#0dbeaf] focus:outline-none"
            >
              <option value="">Oldest first (all ages)</option>
              <option value="sla_breached">SLA Breached (&gt; 24h)</option>
              <option value="over_12h">Waiting 12h+</option>
              <option value="expiring_soon">Expiring soon / Expired</option>
            </select>
            {hasFilters && (
              <motion.button
                {...rowMotion}
                type="button"
                onClick={onResetFilters}
                className="shrink-0 rounded-lg border border-[#E7EFF7] px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F5F8FC]"
              >
                Reset
              </motion.button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={onRetry} />
      ) : items.length === 0 ? (
        <motion.div {...rowMotion}>
          <EmptyState
            title="No verification records match"
            message="There are no submissions matching the current queue status and filters."
            action={
              hasFilters ? (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="rounded-lg !bg-[#0dbeaf] px-4 py-2 text-xs font-bold !text-white"
                >
                  Clear filters
                </button>
              ) : null
            }
          />
        </motion.div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-[#E7EFF7] bg-white md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7EFF7] bg-[#F5F8FC] text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Applicant / Facility</th>
                  <th className="px-4 py-3">Type &amp; Region</th>
                  <th className="px-4 py-3">Credential ID</th>
                  <th className="px-4 py-3">Status &amp; Lock</th>
                  <th className="px-4 py-3">SLA Age (Oldest First)</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFF7]">
                {items.map((item) => {
                  const isClaimedByMe =
                    item.claim &&
                    String(item.claim.adminId) === String(currentAdminId);
                  const claiming =
                    actionKey === `${item.role}-${item.profileId}-claim`;

                  return (
                    <motion.tr
                      key={`${item.role}-${item.profileId}`}
                      {...rowMotion}
                      className="transition-colors hover:bg-[#F5F8FC]/70"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F0F7] text-[#142D4E]">
                            {item.role === "EMPLOYER" ? (
                              <Building2
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            ) : (
                              <Stethoscope
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <div>
                            <p className="font-bold text-[#142D4E]">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-[#142D4E]">
                          {item.licenseType ||
                            (item.role === "EMPLOYER"
                              ? "Facility"
                              : "Clinician")}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.region || "Region not specified"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-mono text-[11px] font-semibold text-[#142D4E]">
                          {item.role === "EMPLOYER"
                            ? item.facilityLicenseNumber || "—"
                            : item.licenseNumber || "—"}
                        </p>
                        {item.role === "EMPLOYEE" && item.licenseExpiryDate && (
                          <p
                            className={`mt-0.5 text-[11px] font-semibold ${
                              item.isExpired
                                ? "text-red-700"
                                : item.isExpiringSoon
                                  ? "text-amber-700"
                                  : "text-slate-500"
                            }`}
                          >
                            Exp: {String(item.licenseExpiryDate).slice(0, 10)}
                            {item.isExpired
                              ? " (Expired)"
                              : item.isExpiringSoon
                                ? ` (${item.daysUntilExpiry}d left)`
                                : ""}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="space-y-1.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              STATUS_BADGES[item.verificationStatus] ||
                              STATUS_BADGES.unverified
                            }`}
                          >
                            {STATUS_LABELS[item.verificationStatus] ||
                              item.verificationStatus}
                          </span>
                          {item.claim && (
                            <p className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-800">
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              {isClaimedByMe
                                ? "Claimed by you"
                                : `Claimed by ${item.claim.adminName}`}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              item.slaBreached
                                ? "text-red-700"
                                : item.slaAgeHours >= 18
                                  ? "text-amber-700"
                                  : "text-[#142D4E]"
                            }`}
                          >
                            {item.slaBreached ? (
                              <AlertTriangle
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Clock
                                className="h-3.5 w-3.5 text-slate-400"
                                aria-hidden="true"
                              />
                            )}
                            {formatSlaDuration(item.slaAgeHours)}
                          </span>
                          {item.slaBreached && (
                            <p className="inline-block rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-red-700">
                              SLA Breached (&gt;24h)
                            </p>
                          )}
                          <p className="text-[11px] text-slate-400">
                            {item.submittedAt
                              ? new Date(item.submittedAt).toLocaleDateString()
                              : "—"}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-2">
                          {canReview &&
                            item.verificationStatus === "submitted" && (
                              <button
                                type="button"
                                disabled={Boolean(actionKey)}
                                onClick={() => onClaim(item)}
                                className="rounded-lg border border-[#18A999]/40 bg-[#DDF5F0]/70 px-2.5 py-1.5 text-xs font-bold text-[#0F766E] transition hover:bg-[#DDF5F0] disabled:opacity-50"
                              >
                                {claiming ? "Claiming..." : "Claim"}
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => onInspect(item)}
                            className="inline-flex items-center gap-1 rounded-lg !bg-[#0dbeaf] px-3 py-1.5 text-xs font-bold !text-white transition hover:!bg-[#14d3c3] active:scale-95"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Inspect
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <ul className="space-y-3 md:hidden">
            {items.map((item) => (
              <motion.li
                key={`${item.role}-${item.profileId}`}
                {...rowMotion}
                className="rounded-xl border border-[#E7EFF7] bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#142D4E]">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.role} · {item.licenseType || "General"} ·{" "}
                      {item.region || "No region"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      STATUS_BADGES[item.verificationStatus] ||
                      STATUS_BADGES.unverified
                    }`}
                  >
                    {STATUS_LABELS[item.verificationStatus] ||
                      item.verificationStatus}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={
                      item.slaBreached
                        ? "font-bold text-red-700"
                        : "text-slate-600"
                    }
                  >
                    Queue age: {formatSlaDuration(item.slaAgeHours)}
                    {item.slaBreached ? " (SLA Breached)" : ""}
                  </span>
                  {item.claim && (
                    <span className="text-sky-800 font-semibold">
                      Claimed by {item.claim.adminName}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {canReview && item.verificationStatus === "submitted" && (
                    <button
                      type="button"
                      disabled={Boolean(actionKey)}
                      onClick={() => onClaim(item)}
                      className="flex-1 rounded-lg border border-[#18A999]/40 bg-[#DDF5F0]/70 py-2 text-xs font-bold text-[#0F766E]"
                    >
                      Claim
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onInspect(item)}
                    className="flex-1 rounded-lg !bg-[#0dbeaf] py-2 text-xs font-bold !text-white"
                  >
                    Inspect credentials
                  </button>
                </div>
              </motion.li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
