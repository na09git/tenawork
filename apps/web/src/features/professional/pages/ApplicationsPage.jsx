import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, MapPin, Search } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import ApplicationTimeline from "../components/ApplicationTimeline";
import {
  APPLICATION_STATUS_ORDER,
  APPLICATION_STATUS_STYLES,
  formatShortDate,
} from "../constants/applicationStatus";
import useApplications from "../hooks/useApplication";

export function filterApplications(
  applications,
  { statusFilter = "All", keyword = "" } = {},
) {
  const normalizedKeyword = keyword.trim().toLowerCase();

  return applications.filter((app) => {
    if (statusFilter !== "All" && app.status !== statusFilter) {
      return false;
    }
    if (!normalizedKeyword) return true;

    const haystack = [app.role, app.hospital, app.city, app.location]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedKeyword);
  });
}

export function resolveSelectedApplication(visibleApps, selectedId) {
  if (!Array.isArray(visibleApps) || visibleApps.length === 0) return null;
  if (selectedId !== null && selectedId !== undefined) {
    const match = visibleApps.find(
      (app) => String(app.id) === String(selectedId),
    );
    if (match) return match;
  }
  return visibleApps[0];
}

function SubmittedCoverLetter({ coverLetter }) {
  const text = typeof coverLetter === "string" ? coverLetter.trim() : "";

  return (
    <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-[#142D4E]">
        <FileText className="h-4 w-4 text-[#18A999]" />
        Submitted cover letter
      </h2>
      {text ? (
        <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-[#243247]">
          {text}
        </p>
      ) : (
        <p className="mt-2 text-xs text-slate-500">
          No cover letter was submitted with this application.
        </p>
      )}
    </section>
  );
}

export default function ApplicationsPage() {
  const { applications, loading, error, retry } = useApplications();
  const [statusFilter, setStatusFilter] = useState("All");
  const [keyword, setKeyword] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  const statusCounts = useMemo(() => {
    const counts = { All: applications.length };
    for (const status of APPLICATION_STATUS_ORDER) {
      if (status !== "All") counts[status] = 0;
    }
    for (const app of applications) {
      if (app.status) {
        counts[app.status] = (counts[app.status] || 0) + 1;
      }
    }
    return counts;
  }, [applications]);

  const visibleApps = useMemo(
    () => filterApplications(applications, { statusFilter, keyword }),
    [applications, statusFilter, keyword],
  );

  const selectedApp = useMemo(
    () => resolveSelectedApplication(visibleApps, selectedId),
    [visibleApps, selectedId],
  );

  // Keep selectedId aligned with the first visible item whenever filters hide the previous selection
  useEffect(() => {
    const nextId = selectedApp ? selectedApp.id : null;
    if (String(nextId ?? "") !== String(selectedId ?? "")) {
      setSelectedId(nextId);
    }
  }, [selectedApp, selectedId]);

  const hasActiveFilters = statusFilter !== "All" || keyword.trim() !== "";

  function resetFilters() {
    setStatusFilter("All");
    setKeyword("");
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#142D4E]">
            Applications
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {loading
              ? "Loading your submitted applications..."
              : `${applications.length} ${applications.length === 1 ? "application" : "applications"} submitted`}
          </p>
        </div>

        <Link
          to="/jobs"
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#142D4E] px-4 text-sm font-bold text-white transition hover:bg-[#0F766E]"
        >
          Find jobs
        </Link>
      </header>

      {loading ? (
        <div className="space-y-3">
          <LoadingSkeleton count={3} />
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={retry} />
      ) : applications.length === 0 ? (
        <EmptyState
          title="No applications yet"
          message="Apply to healthcare roles to track your status and review progress here."
          action={
            <Link
              to="/jobs"
              className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
            >
              Find jobs
            </Link>
          }
        />
      ) : (
        <>
          {/* Filters & Search */}
          <section
            aria-label="Filter applications"
            className="space-y-4 rounded-xl border border-[#E7EFF7] bg-white p-4"
          >
            <div className="flex flex-wrap gap-2" role="group" aria-label="Application status filter">
              {APPLICATION_STATUS_ORDER.map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(status)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                      active
                        ? "border-[#142D4E] bg-[#142D4E] text-white"
                        : "border-[#E7EFF7] bg-white text-[#142D4E] hover:border-[#18A999]"
                    }`}
                  >
                    <span>{status}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-[#F5F8FC] text-slate-500"
                      }`}
                    >
                      {statusCounts[status] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="max-w-md">
              <label
                htmlFor="applications-search"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Search applications
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="applications-search"
                  type="search"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Search by role, employer, or city"
                  className="h-10 w-full rounded-lg border border-[#E7EFF7] bg-white pl-9 pr-3 text-sm text-[#142D4E] transition hover:border-slate-300 focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
                />
              </div>
            </div>
          </section>

          {visibleApps.length === 0 ? (
            <EmptyState
              title="No matching applications"
              message="Try choosing a different status or clearing your search."
              action={
                hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center rounded-lg bg-[#142D4E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0F766E]"
                  >
                    Reset filters
                  </button>
                )
              }
            />
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
              <ul className="space-y-4">
                {visibleApps.map((app) => {
                  const isSelected =
                    selectedApp && String(selectedApp.id) === String(app.id);
                  const place =
                    app.city || app.location || "Location not specified";

                  return (
                    <li key={app.id}>
                      <article
                        className={`overflow-hidden rounded-xl border bg-white transition ${
                          isSelected
                            ? "border-[#18A999] ring-2 ring-[#18A999]/20"
                            : "border-[#E7EFF7] hover:border-slate-300"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(app.id)}
                          aria-pressed={Boolean(isSelected)}
                          className="block w-full p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#18A999] sm:p-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h2 className="text-base font-extrabold text-[#142D4E]">
                                {app.role}
                              </h2>
                              <p className="mt-0.5 text-sm font-medium text-slate-600">
                                {app.hospital}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3.5 w-3.5 text-[#18A999]" />
                                  {place}
                                </span>
                                {app.dateApplied && (
                                  <span>
                                    Applied {formatShortDate(app.dateApplied)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <span
                              className={`inline-block shrink-0 rounded-md px-2.5 py-1 text-xs font-bold ${
                                APPLICATION_STATUS_STYLES[app.status] ||
                                "bg-[#E8F0F7] text-[#142D4E]"
                              }`}
                            >
                              {app.status}
                            </span>
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7EFF7] px-4 py-3 sm:px-5">
                          {app.isActive === false ? (
                            <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                              No longer active
                            </span>
                          ) : app.jobId ? (
                            <Link
                              to={`/jobs/${app.jobId}`}
                              state={{ from: "/pro/applications" }}
                              className="text-xs font-bold text-[#0F766E] hover:underline sm:text-sm"
                            >
                              View job
                            </Link>
                          ) : (
                            <span />
                          )}

                          <span className="text-xs font-semibold text-slate-400">
                            {isSelected
                              ? "Selected for status details"
                              : "Select to view status"}
                          </span>
                        </div>

                        {isSelected && (
                          <div className="space-y-4 border-t border-[#E7EFF7] bg-[#F5F8FC]/60 p-4 lg:hidden">
                            <ApplicationTimeline application={app} />
                            <SubmittedCoverLetter coverLetter={app.coverLetter} />
                          </div>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ul>

              {selectedApp && (
                <aside
                  aria-label="Selected application status"
                  className="hidden space-y-4 lg:sticky lg:top-24 lg:block"
                >
                  <ApplicationTimeline application={selectedApp} />
                  <SubmittedCoverLetter coverLetter={selectedApp.coverLetter} />
                </aside>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
