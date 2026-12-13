import { Link } from "react-router-dom";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import JobMatchCard from "../components/JobMatchCard";
import useApplications from "../hooks/useApplication";
import useSavedJobs from "../hooks/useSavedJobs";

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

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold text-[#142D4E]">Saved jobs</h1>
        <p className="mt-1 text-sm text-slate-500">
          {loading
            ? "Loading your saved roles..."
            : `${savedJobs.length} saved ${savedJobs.length === 1 ? "role" : "roles"}`}
        </p>
      </header>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <LoadingSkeleton count={1} />
          <LoadingSkeleton count={1} />
          <LoadingSkeleton count={1} />
        </div>
      ) : error ? (
        <ErrorBanner message={error} onRetry={retry} />
      ) : savedJobs.length === 0 ? (
        <EmptyState
          title="No saved jobs yet"
          message="Bookmark roles while browsing to compare and apply later."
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {savedJobs.map((job) => {
            const appliedStatus = appliedByJobId.get(String(job.id));
            return (
              <JobMatchCard
                key={job.id}
                job={job}
                linkState={{ from: "/pro/saved" }}
                isSaved={isSaved(job.id)}
                onToggleSave={toggleSave}
                bookmarkDisabled={!canToggle || Boolean(pendingIds[String(job.id)])}
                statusBadge={
                  appliedStatus ? (
                    <span className="inline-block rounded-md bg-[#DDF5F0] px-2.5 py-1 text-xs font-bold text-[#0F6E64]">
                      {appliedStatus}
                    </span>
                  ) : null
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
