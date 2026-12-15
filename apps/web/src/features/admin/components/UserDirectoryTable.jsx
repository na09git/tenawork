import {
  Ban,
  Building2,
  CreditCard,
  Eye,
  Search,
  Stethoscope,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import VerifiedBadge from "@/features/verification/components/VerifiedBadge.jsx";

export function formatSubscriptionLabel(subscription) {
  if (!subscription || subscription.status === "none") {
    return "Free / Not configured";
  }
  return `${subscription.tier || "Free"} (${subscription.status})`;
}

export default function UserDirectoryTable({
  users = [],
  filters,
  pagination = { page: 1, pages: 1, total: 0 },
  loading = false,
  error = "",
  onFilterChange,
  onResetFilters,
  onPageChange,
  onRetry,
  onSelectUser,
}) {
  const hasFilters =
    filters.role !== "ALL" ||
    filters.status !== "all" ||
    Boolean(filters.verificationStatus && filters.verificationStatus !== "all") ||
    Boolean(filters.subscriptionStatus && filters.subscriptionStatus !== "all") ||
    Boolean(filters.q);

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="grid gap-3 rounded-xl border border-[#E7EFF7] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <label htmlFor="dir-search" className="block text-xs font-semibold text-[#142D4E]">
            Search name, facility, email, specialty
          </label>
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3 py-2 focus-within:border-[#18A999]">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              id="dir-search"
              type="search"
              value={filters.q}
              onChange={(e) => onFilterChange("q", e.target.value)}
              placeholder="e.g. Black Lion, selam@..."
              className="w-full min-w-0 bg-transparent text-xs text-[#142D4E] placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="dir-role" className="block text-xs font-semibold text-[#142D4E]">
            Account type
          </label>
          <select
            id="dir-role"
            value={filters.role}
            onChange={(e) => onFilterChange("role", e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#18A999] focus:outline-none"
          >
            <option value="ALL">All users &amp; orgs</option>
            <option value="EMPLOYEE">Clinicians (EMPLOYEE)</option>
            <option value="EMPLOYER">Hospitals &amp; clinics (EMPLOYER)</option>
          </select>
        </div>

        <div>
          <label htmlFor="dir-status" className="block text-xs font-semibold text-[#142D4E]">
            Account state
          </label>
          <select
            id="dir-status"
            value={filters.status}
            onChange={(e) => onFilterChange("status", e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#18A999] focus:outline-none"
          >
            <option value="all">Active &amp; Suspended</option>
            <option value="active">Active only</option>
            <option value="suspended">Suspended only</option>
          </select>
        </div>

        <div>
          <label htmlFor="dir-verif" className="block text-xs font-semibold text-[#142D4E]">
            Verification &amp; Billing
          </label>
          <div className="mt-1 flex items-center gap-2">
            <select
              id="dir-verif"
              value={filters.verificationStatus || "all"}
              onChange={(e) => onFilterChange("verificationStatus", e.target.value)}
              className="w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#18A999] focus:outline-none"
            >
              <option value="all">All verification states</option>
              <option value="approved">Verified (Approved)</option>
              <option value="submitted">Submitted</option>
              <option value="in_review">In review</option>
              <option value="needs_more_info">Needs more info</option>
              <option value="rejected">Rejected</option>
              <option value="expired">Expired</option>
              <option value="unverified">Unverified</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="shrink-0 rounded-lg border border-[#E7EFF7] px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F5F8FC]"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={onRetry} />
      ) : users.length === 0 ? (
        <EmptyState
          title="No matching accounts"
          message="No clinicians or healthcare facilities matched your directory filters."
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="rounded-lg bg-[#142D4E] px-4 py-2 text-xs font-bold text-white"
              >
                Clear filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-[#E7EFF7] bg-white md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7EFF7] bg-[#F5F8FC] text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Role &amp; Focus</th>
                  <th className="px-4 py-3">Verification</th>
                  <th className="px-4 py-3">Subscription (Read-Only)</th>
                  <th className="px-4 py-3">Account State</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7EFF7]">
                {users.map((u) => (
                  <tr key={u.id} className="transition hover:bg-[#F5F8FC]/70">
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F0F7] text-[#142D4E]">
                          {u.role === "EMPLOYER" ? (
                            <Building2 className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Stethoscope className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div>
                          <p className="font-bold text-[#142D4E]">{u.displayName}</p>
                          <p className="text-[11px] text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <p className="font-semibold text-[#142D4E]">
                        {u.role === "EMPLOYER"
                          ? u.institutionType || "Facility"
                          : u.profession || "Clinician"}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {u.location || "No location"} ·{" "}
                        {u.role === "EMPLOYER"
                          ? `${u.activeJobsCount ?? 0} active jobs`
                          : `${u.applicationsCount ?? 0} applications`}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="space-y-1">
                        <VerifiedBadge
                          status={u.verificationStatus}
                          variant={u.role === "EMPLOYER" ? "facility" : "professional"}
                        />
                        {u.verificationStatus !== "approved" && (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {u.verificationStatus}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                        <CreditCard className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {formatSubscriptionLabel(u.subscription)}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      {u.isSuspended ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700 ring-1 ring-red-200">
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          Suspended
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-[#DDF5F0] px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
                          Active
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onSelectUser(u.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#142D4E] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0F766E]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        View account
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {users.map((u) => (
              <li
                key={u.id}
                className="space-y-3 rounded-xl border border-[#E7EFF7] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#142D4E]">{u.displayName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      u.isSuspended
                        ? "bg-red-50 text-red-700"
                        : "bg-[#DDF5F0] text-[#0F766E]"
                    }`}
                  >
                    {u.isSuspended ? "Suspended" : "Active"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    {u.role} · {u.verificationStatus}
                  </span>
                  <span>{formatSubscriptionLabel(u.subscription)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectUser(u.id)}
                  className="w-full rounded-lg bg-[#142D4E] py-2 text-xs font-bold text-white"
                >
                  View account details
                </button>
              </li>
            ))}
          </ul>

          {pagination.pages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7EFF7] bg-white px-4 py-3 text-xs text-slate-600">
              <span>
                Page <strong className="text-[#142D4E]">{pagination.page}</strong> of{" "}
                <strong className="text-[#142D4E]">{pagination.pages}</strong> (
                {pagination.total} accounts)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => onPageChange(pagination.page - 1)}
                  className="rounded-lg border border-[#E7EFF7] px-3 py-1.5 font-semibold text-[#142D4E] disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => onPageChange(pagination.page + 1)}
                  className="rounded-lg border border-[#E7EFF7] px-3 py-1.5 font-semibold text-[#142D4E] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
