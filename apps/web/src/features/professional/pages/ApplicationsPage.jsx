import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { ArrowRight, FileText, Search } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import ApplicationTimeline from "../components/ApplicationTimeline";
import JobMatchCard from "../components/JobMatchCard";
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
  const search = keyword.trim().toLowerCase();
  return applications.filter((app) => {
    if (statusFilter !== "All" && app.status !== statusFilter) return false;
    if (!search) return true;
    return [app.role, app.hospital, app.city, app.location]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(search);
  });
}

export function resolveSelectedApplication(visibleApps, selectedId) {
  if (!Array.isArray(visibleApps) || visibleApps.length === 0) return null;
  return (
    visibleApps.find((app) => String(app.id) === String(selectedId)) ??
    visibleApps[0]
  );
}

const EASE = [0.22, 1, 0.36, 1];
const BUTTON =
  "inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F766E] px-4 text-sm font-bold text-white transition hover:bg-[#0B5F59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]";

function Details({ app }) {
  const canView = app.jobId && app.isActive !== false;
  const letter =
    typeof app.coverLetter === "string" ? app.coverLetter.trim() : "";
  return (
    <div className="space-y-4">
      {canView && (
        <Link
          to={`/jobs/${app.jobId}`}
          state={{ from: "/pro/applications" }}
          className={`${BUTTON} w-full justify-center`}
        >
          View job
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
      <ApplicationTimeline application={app} />
      <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#142D4E]">
          <FileText className="h-4 w-4 text-[#18A999]" />
          Submitted cover letter
        </h2>
        <p
          className={`mt-3 whitespace-pre-line break-words text-sm leading-relaxed ${letter ? "text-[#243247]" : "text-slate-500"}`}
        >
          {letter || "No cover letter was submitted with this application."}
        </p>
      </section>
    </div>
  );
}

export default function ApplicationsPage() {
  const { applications, loading, error, retry } = useApplications();
  const [statusFilter, setStatusFilter] = useState("All");
  const [keyword, setKeyword] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  const statusCounts = useMemo(() => {
    const counts = { All: applications.length };
    for (const app of applications) {
      if (app.status) counts[app.status] = (counts[app.status] || 0) + 1;
    }
    return counts;
  }, [applications]);

  const visibleApps = useMemo(
    () => filterApplications(applications, { statusFilter, keyword }),
    [applications, statusFilter, keyword],
  );
  const selectedApp = resolveSelectedApplication(visibleApps, selectedId);

  // Remember the visible selection when filters hide the previous one
  useEffect(() => {
    const nextId = selectedApp?.id ?? null;
    if (nextId !== selectedId) setSelectedId(nextId);
  }, [selectedApp, selectedId]);

  function resetFilters() {
    setStatusFilter("All");
    setKeyword("");
  }

  function renderContent() {
    if (loading) return <LoadingSkeleton count={3} />;
    if (error) return <ErrorBanner message={error} onRetry={retry} />;
    if (applications.length === 0) {
      return (
        <EmptyState
          title="No applications yet"
          message="Apply to healthcare roles to track your progress here."
          action={
            <Link to="/jobs" className={BUTTON}>
              Find jobs
            </Link>
          }
        />
      );
    }

    return (
      <>
        {/* Status tabs and search */}
        <section
          aria-label="Filter applications"
          className="flex flex-col gap-3 rounded-2xl border border-[#E7EFF7] bg-white p-2 xl:flex-row xl:items-center xl:justify-between"
        >
          <div
            role="group"
            aria-label="Application status"
            className="flex gap-1 overflow-x-auto p-1"
          >
            {APPLICATION_STATUS_ORDER.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(status)}
                  className={`relative flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#18A999] ${active ? "text-white" : "text-slate-600 hover:bg-[#F5F8FC]"}`}
                >
                  {active && (
                    <motion.span
                      layoutId="status-tab"
                      transition={{ duration: 0.3, ease: EASE }}
                      className="absolute inset-0 rounded-lg bg-[#0F766E]"
                    />
                  )}
                  <span className="relative">{status}</span>
                  <span
                    className={`relative rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-[#E8F0F7] text-slate-600"}`}
                  >
                    {statusCounts[status] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              aria-label="Search applications"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search role, employer or city"
              className="h-10 w-full rounded-lg bg-[#F5F8FC] pl-9 pr-3 text-sm text-[#142D4E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#18A999]"
            />
          </div>
        </section>

        {!selectedApp ? (
          <EmptyState
            title="No matching applications"
            message="Choose a different status or clear your search."
            action={
              <button type="button" onClick={resetFilters} className={BUTTON}>
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <ul className="space-y-3">
              <AnimatePresence initial mode="popLayout">
                {visibleApps.map((app, index) => {
                  const isSelected = selectedApp.id === app.id;
                  return (
                    <motion.li
                      key={app.id}
                      layout="position"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: {
                          delay: Math.min(index, 6) * 0.05,
                          duration: 0.3,
                          ease: EASE,
                        },
                      }}
                      exit={{ opacity: 0, scale: 0.98 }}
                    >
                      <JobMatchCard
                        job={{
                          ...app.job,
                          id: app.jobId,
                          title: app.role,
                          company_name: app.hospital,
                          city: app.city,
                          location: app.location,
                          is_active: app.isActive,
                        }}
                        onSelect={() => setSelectedId(app.id)}
                        selected={isSelected}
                        dateLabel={
                          app.dateApplied
                            ? `Applied ${formatShortDate(app.dateApplied)}`
                            : null
                        }
                        statusBadge={
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${APPLICATION_STATUS_STYLES[app.status] || "bg-[#E8F0F7] text-[#142D4E]"}`}
                          >
                            {app.status}
                          </span>
                        }
                      />

                      {/* Mobile: details open under the selected card */}
                      <AnimatePresence initial={false}>
                        {isSelected && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease: EASE }}
                            className="overflow-hidden lg:hidden"
                          >
                            <div className="pt-3">
                              <Details app={app} />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>

            <aside
              aria-label="Selected application"
              className="hidden lg:sticky lg:top-24 lg:block"
            >
              <motion.div
                key={selectedApp.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, ease: EASE }}
              >
                <Details app={selectedApp} />
              </motion.div>
            </aside>
          </div>
        )}
      </>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
              Applications
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {loading
                ? "Loading your applications..."
                : "Track where each of your applications stands."}
            </p>
          </div>
          <Link to="/jobs" className={BUTTON}>
            <Search className="h-4 w-4" />
            Find jobs
          </Link>
        </header>

        {renderContent()}
      </div>
    </MotionConfig>
  );
}
