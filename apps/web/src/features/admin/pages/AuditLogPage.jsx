import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ScrollText, Search } from "lucide-react";
import AuditLogFeed from "@/features/admin/components/AuditLogFeed.jsx";
import { getAuditLogs } from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

const DEFAULT_FILTERS = {
  q: "",
  action: "",
  targetType: "",
  from: "",
  to: "",
};

const TARGET_TYPE_OPTIONS = [
  { value: "", label: "All targets" },
  { value: "user", label: "Users / Roles" },
  { value: "employee_profile", label: "Employee Profiles" },
  { value: "employer_profile", label: "Employer Profiles" },
  { value: "admin_route", label: "Admin Routes (Denied)" },
];

export default function AuditLogPage() {
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async (filters, pageNumber) => {
    setLoading(true);
    setError("");
    try {
      const params = { page: pageNumber, limit: 25 };
      if (filters.q.trim()) params.q = filters.q.trim();
      if (filters.action.trim()) params.action = filters.action.trim();
      if (filters.targetType) params.targetType = filters.targetType;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;

      const data = await getAuditLogs(params);
      setLogs(Array.isArray(data?.logs) ? data.logs : []);
      setPagination(data?.pagination || { page: pageNumber, limit: 25, total: 0, pages: 1 });
    } catch (err) {
      setError(getErrorMessage(err) || "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs(appliedFilters, page);
  }, [appliedFilters, page, loadLogs]);

  function handleFilterSubmit(e) {
    e.preventDefault();
    setPage(1);
    setAppliedFilters(draftFilters);
  }

  function handleReset() {
    setDraftFilters(DEFAULT_FILTERS);
    setAppliedFilters(DEFAULT_FILTERS);
    setPage(1);
  }

  const hasActiveFilters = Object.values(appliedFilters).some((v) => Boolean(v));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0F766E]">
            <ScrollText className="h-4 w-4" aria-hidden="true" />
            Append-only governance log
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E]">Audit Logs</h1>
          <p className="mt-1 text-sm text-slate-500">
            Immutable record of admin reviews, role changes, and denied access attempts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadLogs(appliedFilters, page)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E7EFF7] bg-white px-3.5 py-2 text-xs font-bold text-[#142D4E] transition hover:bg-[#F5F8FC] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </header>

      <form
        onSubmit={handleFilterSubmit}
        className="grid gap-3 rounded-xl border border-[#E7EFF7] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="lg:col-span-2">
          <label htmlFor="audit-search-q" className="block text-xs font-semibold text-[#142D4E]">
            Search actor, action, target ID, reason
          </label>
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3 py-2 focus-within:border-[#18A999]">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              id="audit-search-q"
              type="search"
              value={draftFilters.q}
              onChange={(e) => setDraftFilters((prev) => ({ ...prev, q: e.target.value }))}
              placeholder="e.g. verification, fira@example.com"
              className="w-full min-w-0 bg-transparent text-xs text-[#142D4E] placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="audit-action-filter" className="block text-xs font-semibold text-[#142D4E]">
            Action exact
          </label>
          <input
            id="audit-action-filter"
            type="text"
            value={draftFilters.action}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, action: e.target.value }))}
            placeholder="e.g. verification.reject"
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] placeholder:text-slate-400 focus:border-[#18A999] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="audit-target-filter" className="block text-xs font-semibold text-[#142D4E]">
            Target type
          </label>
          <select
            id="audit-target-filter"
            value={draftFilters.targetType}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, targetType: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#18A999] focus:outline-none"
          >
            {TARGET_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="audit-from-date" className="block text-xs font-semibold text-[#142D4E]">
            From date
          </label>
          <input
            id="audit-from-date"
            type="date"
            value={draftFilters.from}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, from: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#18A999] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="audit-to-date" className="block text-xs font-semibold text-[#142D4E]">
            To date
          </label>
          <input
            id="audit-to-date"
            type="date"
            value={draftFilters.to}
            onChange={(e) => setDraftFilters((prev) => ({ ...prev, to: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E] focus:border-[#18A999] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-6">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-[#E7EFF7] px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-[#F5F8FC]"
            >
              Clear filters
            </button>
          )}
          <button
            type="submit"
            className="rounded-lg bg-[#142D4E] px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#0F766E]"
          >
            Apply filters
          </button>
        </div>
      </form>

      <AuditLogFeed
        logs={logs}
        loading={loading}
        error={error}
        onRetry={() => loadLogs(appliedFilters, page)}
        emptyTitle="No matching audit entries"
        emptyMessage={
          hasActiveFilters
            ? "Try broadening your search terms or clearing the date filter."
            : "No admin events have been recorded yet."
        }
        showIp
      />

      {!loading && !error && pagination.pages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7EFF7] bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Page <strong className="text-[#142D4E]">{pagination.page}</strong> of{" "}
            <strong className="text-[#142D4E]">{pagination.pages}</strong> ({pagination.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#E7EFF7] px-3 py-1.5 font-semibold text-[#142D4E] transition hover:bg-[#F5F8FC] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#E7EFF7] px-3 py-1.5 font-semibold text-[#142D4E] transition hover:bg-[#F5F8FC] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
