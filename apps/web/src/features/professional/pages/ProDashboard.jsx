import { Link } from "react-router-dom";
import { CalendarDays, Eye, FileText, Sparkle } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import KpiCard from "@/components/shared/KpiCard";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import ApplicationTimeline from "../components/ApplicationTimeline";
import InterviewScheduleCard from "../components/InterviewScheduleCard";
import JobMatchCard from "../components/JobMatchCard";
import MatchBadge from "../components/MatchBadge";
import MatchRationaleBox from "../components/MatchRationaleBox";
import useApplications from "../hooks/useApplication";
import useJobMatches from "../hooks/useJobMatches";

export default function ProDashboardPage() {
  const { matches, loading, error, retry } = useJobMatches();
  const topMatches = [...matches].sort((a, b) => b.score - a.score).slice(0, 3);

  const apps = useApplications();
  const active = apps.applications.filter((app) => !app.closed);
  // Shows the date once the API sends interviewDate
  const interviews = active
    .filter((app) => app.status === "Interview")
    .map((app) => ({
      ...app,
      when: app.interviewDate
        ? new Date(app.interviewDate).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
        : "Date to be confirmed",
    }));
  const ready = !apps.loading && !apps.error;

  function renderPipeline() {
    if (apps.loading) return <LoadingSkeleton count={2} />;
    if (apps.error) return <ErrorBanner message={apps.error} onRetry={apps.retry} />;
    return (
      <>
        <InterviewScheduleCard interviews={interviews} />
        {active[0] ? (
          <ApplicationTimeline application={active[0]} />
        ) : (
          <EmptyState title="No active applications" message="Jobs you apply to will appear here." />
        )}
      </>
    );
  }

  function renderMatches() {
    if (loading) return <LoadingSkeleton count={3} />;
    if (error) return <ErrorBanner message={error} onRetry={retry} />;
    if (topMatches.length === 0) {
      return (
        <EmptyState
          title="No matches yet"
          message="Tune your preferences to get recommendations."
          action={<Link to="/pro/preferences" className="text-sm font-bold text-[#0F766E]">Tune preferences</Link>}
        />
      );
    }
    return topMatches.map((job) => (
      <JobMatchCard
        key={job.id}
        job={job}
        badge={<MatchBadge score={job.score} />}
        rationale={<MatchRationaleBox>{job.rationale}</MatchRationaleBox>}
      />
    ));
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#142D4E]">Overview</h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard icon={Sparkle} label="Top Match Score" value={topMatches[0] ? `${topMatches[0].score}%` : "—"} />
        <KpiCard icon={FileText} label="Active Applications" value={ready ? active.length : "—"} />
        <KpiCard icon={CalendarDays} label="Upcoming Interviews" value={ready ? interviews.length : "—"} />
        <KpiCard icon={Eye} label="Profile Views" value="—" />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <section aria-labelledby="matches-title" className="space-y-4 lg:col-span-2">
          <h2 id="matches-title" className="text-lg font-bold text-[#142D4E]">Top AI job matches</h2>
          {renderMatches()}
        </section>
        <div className="space-y-6">
          {renderPipeline()}
        </div>
      </div>
    </div>
  );
}