import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import AuditLogFeed from "@/features/admin/components/AuditLogFeed.jsx";
import { getAuditLogs } from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

const PAGE_SIZE = 25;

const DEFAULT_FILTERS = { q: "", action: "", targetType: "", from: "", to: "" };

const TARGET_TYPE_OPTIONS = [
  { value: "", label: "All targets" },
  { value: "user", label: "Users / Roles" },
  { value: "employee_profile", label: "Employee Profiles" },
  { value: "employer_profile", label: "Employer Profiles" },
  { value: "admin_route", label: "Admin Routes (Denied)" },
];

const FILTER_LABELS = {
  q: "Search",
  action: "Action",
  targetType: "Target",
  from: "From",
  to: "To",
};

const FIELD =
  "mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-[#142D4E] placeholder:text-slate-400 focus:border-[#18A999] focus:outline-none focus:ring-2 focus:ring-[#18A999]/30";

const BUTTON =
  "inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-[#142D4E] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#18A999] disabled:opacity-40";

function Field({ id, label, className = "", children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="block text-xs font-medium text-slate-600">
        {label}
      </label>
      {children}
    </div>
  );
}

export default function AuditLogPage() {
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async (filters, pageNumber) => {
    setLoading(true);
    setError("");
    try {
      const params = { page: pageNumber, limit: PAGE_SIZE };
      if (filters.q.trim()) params.q = filters.q.trim();
      if (filters.action.trim()) params.action = filters.action.trim();
      if (filters.targetType) params.targetType = filters.targetType;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;

      const data = await getAuditLogs(params);
      setLogs(Array.isArray(data?.logs) ? data.logs : []);
      setPagination(
        data?.pagination || {
          page: pageNumber,
          limit: PAGE_SIZE,
          total: 0,
          pages: 1,
        },
      );
    } catch (err) {
      setError(getErrorMessage(err) || "Failed to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs(appliedFilters, page);
  }, [appliedFilters, page, loadLogs]);

  const setDraft = (key) => (e) => {
    const { value } = e.target;
    setDraftFilters((prev) => ({ ...prev, [key]: value }));
  };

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

  function removeFilter(key) {
    setDraftFilters((prev) => ({ ...prev, [key]: "" }));
    setAppliedFilters((prev) => ({ ...prev, [key]: "" }));
    setPage(1);
  }

  const activeFilters = Object.entries(appliedFilters).filter(([, v]) =>
    Boolean(v),
  );
  const hasActiveFilters = activeFilters.length > 0;

  const displayValue = (key, value) =>
    key === "targetType"
      ? TARGET_TYPE_OPTIONS.find((o) => o.value === value)?.label || value
      : value;

  const limit = pagination.limit || PAGE_SIZE;
  const first = (pagination.page - 1) * limit + 1;
  const last = Math.min(pagination.page * limit, pagination.total);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#142D4E]">
            Audit logs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Append-only record of admin reviews, role changes, and denied access
            attempts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadLogs(appliedFilters, page)}
          disabled={loading}
          className={BUTTON}
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "motion-safe:animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white">
        <form
          onSubmit={handleFilterSubmit}
          className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-6"
        >
          <Field
            id="audit-search-q"
            label="Search actor, action, target ID, reason"
            className="xl:col-span-2"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 mt-0.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="audit-search-q"
                type="search"
                value={draftFilters.q}
                onChange={setDraft("q")}
                placeholder="e.g. verification, fira@example.com"
                className={`${FIELD} pl-9`}
              />
            </div>
          </Field>

          <Field id="audit-action-filter" label="Exact action">
            <input
              id="audit-action-filter"
              type="text"
              value={draftFilters.action}
              onChange={setDraft("action")}
              placeholder="e.g. verification.reject"
              className={FIELD}
            />
          </Field>

          <Field id="audit-target-filter" label="Target type">
            <select
              id="audit-target-filter"
              value={draftFilters.targetType}
              onChange={setDraft("targetType")}
              className={FIELD}
            >
              {TARGET_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </Field>

          <Field id="audit-from-date" label="From date">
            <input
              id="audit-from-date"
              type="date"
              value={draftFilters.from}
              max={draftFilters.to || undefined}
              onChange={setDraft("from")}
              className={FIELD}
            />
          </Field>

          <Field id="audit-to-date" label="To date">
            <input
              id="audit-to-date"
              type="date"
              value={draftFilters.to}
              min={draftFilters.from || undefined}
              onChange={setDraft("to")}
              className={FIELD}
            />
          </Field>

          <div className="flex justify-end sm:col-span-2 xl:col-span-6">
            <button
              type="submit"
              className="h-9 rounded-md bg-[#142D4E] px-4 text-sm font-medium text-white hover:bg-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#18A999] focus:ring-offset-2"
            >
              Apply filters
            </button>
          </div>
        </form>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-4 py-3">
            {activeFilters.map(([key, value]) => (
              <button
                key={key}
                type="button"
                onClick={() => removeFilter(key)}
                aria-label={`Remove ${FILTER_LABELS[key]} filter`}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs text-[#142D4E] hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-[#18A999]"
              >
                <span className="truncate">
                  {FILTER_LABELS[key]}: {displayValue(key, value)}
                </span>
                <X className="h-3 w-3 shrink-0" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-semibold text-[#0F766E] hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </section>

      <section className="min-w-0 rounded-lg border border-slate-200 bg-white">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-[#142D4E]">Events</h2>
          {!loading && !error && (
            <span className="text-xs tabular-nums text-slate-500">
              {Number(pagination.total || 0).toLocaleString()}{" "}
              {hasActiveFilters ? "matching" : "total"}
            </span>
          )}
        </header>

        <div className="p-4">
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
        </div>

        {!loading && !error && pagination.total > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
            <span className="text-xs tabular-nums text-slate-500">
              Showing {first}–{last} of {pagination.total}, page{" "}
              {pagination.page} of {pagination.pages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={BUTTON}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className={BUTTON}
              >
                Next
              </button>
            </div>
          </footer>
        )}
      </section>
    </div>
  );
}
