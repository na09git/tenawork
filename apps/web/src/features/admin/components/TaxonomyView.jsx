import { Plus, RefreshCw, Search, X } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";

const STATUS_DOT = {
  active: "bg-[#18A999]",
  deprecated: "bg-amber-500",
  merged: "bg-slate-400",
};

const FOCUS = "focus:outline-none focus:ring-2 focus:ring-[#18A999]";
const ACTION = `rounded px-2 py-1 text-xs font-semibold hover:bg-slate-100 ${FOCUS}`;

export default function TaxonomyView({
  tabs,
  category,
  onCategory,
  statusFilter,
  onStatus,
  searchQuery,
  onSearch,
  terms,
  loading,
  error,
  notice,
  onDismissNotice,
  formatUsage,
  onRefresh,
  onCreate,
  onHistory,
  onEdit,
  onStatusChange,
  onMerge,
}) {
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#142D4E]">
            Clinical taxonomy
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage specialties, license types and languages used across profiles
            and jobs.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={`inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-[#142D4E] hover:bg-slate-50 disabled:opacity-50 ${FOCUS}`}
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "motion-safe:animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={onCreate}
            className={`inline-flex h-9 items-center gap-2 rounded-md bg-[#10b7a9] px-4 text-sm font-medium text-white hover:bg-[#14c1b2] ${FOCUS}`}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add term
          </button>
        </div>
      </header>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-[#18A999]/30 bg-[#DDF5F0] px-4 py-2.5 text-sm text-[#0F6E64]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss notice"
            className={`rounded p-1 ${FOCUS}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Taxonomy categories"
        className="flex gap-6 overflow-x-auto border-b border-slate-200"
      >
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={category === tab.value}
            onClick={() => onCategory(tab.value)}
            className={`whitespace-nowrap border-b-2 px-1 pb-2.5 text-sm font-medium ${FOCUS} ${
              category === tab.value
                ? "border-[#18A999] text-[#142D4E]"
                : "border-transparent text-slate-500 hover:text-[#142D4E]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search taxonomy terms"
              value={searchQuery}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search name or synonym"
              className={`h-9 w-full rounded-md border border-slate-300 pl-9 pr-3 text-sm text-[#142D4E] ${FOCUS}`}
            />
          </div>
          <select
            aria-label="Filter taxonomy status"
            value={statusFilter}
            onChange={(e) => onStatus(e.target.value)}
            className={`h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-[#142D4E] ${FOCUS}`}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="deprecated">Deprecated</option>
            <option value="merged">Merged</option>
          </select>
          {!loading && !error && (
            <span className="ml-auto text-xs text-slate-500">
              {terms.length} {terms.length === 1 ? "term" : "terms"}
            </span>
          )}
        </div>

        {loading ? (
          <div className="p-4">
            <LoadingSkeleton count={3} />
          </div>
        ) : error ? (
          <div className="p-4">
            <ErrorBanner message={error} onRetry={onRefresh} />
          </div>
        ) : terms.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No taxonomy terms found"
              message="Try adjusting the search or add a new term to this category."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  {["Term", "Status", "Usage", "Version"].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {terms.map((term) => (
                  <tr key={term.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#142D4E]">
                        {term.name}
                      </div>
                      {term.synonyms?.length > 0 && (
                        <div className="max-w-xs text-xs text-slate-500">
                          Synonyms: {term.synonyms.join(", ")}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 capitalize text-slate-700">
                        <span
                          className={`h-2 w-2 rounded-full ${STATUS_DOT[term.status] || STATUS_DOT.active}`}
                          aria-hidden="true"
                        />
                        {term.status}
                      </span>
                      {term.status === "merged" && term.merged_into_name && (
                        <div className="text-xs text-slate-500">
                          into {term.merged_into_name}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatUsage(term.usage)}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-500">
                      v{term.version}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onHistory(term)}
                        className={`${ACTION} text-[#142D4E]`}
                      >
                        History
                      </button>
                      {term.status !== "merged" && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(term)}
                            className={`${ACTION} text-[#142D4E]`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onMerge(term)}
                            className={`${ACTION} text-[#142D4E]`}
                          >
                            Merge
                          </button>
                          {term.status === "active" ? (
                            <button
                              type="button"
                              onClick={() => onStatusChange("deprecate", term)}
                              className={`${ACTION} text-amber-700`}
                            >
                              Deprecate
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onStatusChange("reactivate", term)}
                              className={`${ACTION} text-[#0F766E]`}
                            >
                              Reactivate
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
