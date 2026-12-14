import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { Bookmark, Search } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import JobMatchCard from "../components/JobMatchCard";
import useApplications from "../hooks/useApplication";
import useSavedJobs from "../hooks/useSavedJobs";

const EASE = [0.22, 1, 0.36, 1];
const BUTTON =
  "inline-flex h-10 items-center gap-2 rounded-lg bg-[#0F766E] px-4 text-sm font-bold text-white transition hover:bg-[#0B5F59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18A999]";

export default function SavedJobsPage() {
  const {
    savedJobs,
    loading,
    error,
    canToggle,
    pendingIds,
    isSaved,
    toggleSave,
    retry,
  } = useSavedJobs();
  const apps = useApplications();
  const appliedByJobId = new Map(
    apps.applications.map((a) => [String(a.jobId), a.status]),
  );
  const [keyword, setKeyword] = useState("");

  const search = keyword.trim().toLowerCase();
  const visibleJobs = savedJobs.filter((job) =>
    [job.title, job.company_name, job.city, job.location]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(search),
  );

  function renderContent() {
    if (loading) return <LoadingSkeleton count={3} />;
    if (error) return <ErrorBanner message={error} onRetry={retry} />;
    if (savedJobs.length === 0) {
      return (
        <EmptyState
          title="No saved jobs yet"
          message="Bookmark roles while browsing to compare and apply later."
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
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E7EFF7] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <p
            className="flex items-center gap-2 px-1 text-sm text-slate-600"
            aria-live="polite"
          >
            <Bookmark className="h-4 w-4 text-[#18A999]" fill="currentColor" />
            <span>
              <strong className="text-[#142D4E]">{savedJobs.length}</strong>{" "}
              saved {savedJobs.length === 1 ? "role" : "roles"}
            </span>
          </p>
          <div className="relative w-full sm:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              aria-label="Search saved jobs"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search role, employer or city"
              className="h-10 w-full rounded-lg bg-[#F5F8FC] pl-9 pr-3 text-sm text-[#142D4E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#18A999]"
            />
          </div>
        </div>

        {visibleJobs.length === 0 ? (
          <EmptyState
            title="No matching saved jobs"
            message="Try a different role, employer or city."
            action={
              <button
                type="button"
                onClick={() => setKeyword("")}
                className={BUTTON}
              >
                Clear search
              </button>
            }
          />
        ) : (
          <ul className="space-y-3">
            <AnimatePresence mode="popLayout">
              {visibleJobs.map((job, index) => {
                const appliedStatus = appliedByJobId.get(String(job.id));
                return (
                  <motion.li
                    key={job.id}
                    layout
                    initial={{ opacity: 0, y: 14 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      transition: {
                        delay: Math.min(index, 6) * 0.05,
                        duration: 0.3,
                        ease: EASE,
                      },
                    }}
                    exit={{
                      opacity: 0,
                      scale: 0.95,
                      transition: { duration: 0.2 },
                    }}
                    whileHover={{ y: -2 }}
                  >
                    <JobMatchCard
                      job={job}
                      linkState={{ from: "/pro/saved" }}
                      isSaved={isSaved(job.id)}
                      onToggleSave={toggleSave}
                      bookmarkDisabled={
                        !canToggle || Boolean(pendingIds[String(job.id)])
                      }
                      statusBadge={
                        appliedStatus ? (
                          <span className="inline-block rounded-full bg-[#DDF5F0] px-2.5 py-1 text-xs font-bold text-[#0F6E64]">
                            {appliedStatus}
                          </span>
                        ) : null
                      }
                    />
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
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
              Saved jobs
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {loading
                ? "Loading your saved roles..."
                : "Compare your shortlisted roles and apply when you're ready."}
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
