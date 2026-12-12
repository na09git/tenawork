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
import useJobMatches from "../hooks/useJobMatches";

// Sample data until the applications API is ready
const INTERVIEWS = [
  {
    id: 1,
    role: "Critical Care Nurse",
    hospital: "Kora Referral Hospital",
    when: "Tue, Dec 15 · 10:00 AM",
  },
];
const APPLICATION = {
  role: "Critical Care Nurse",
  hospital: "Kora Referral Hospital",
  status: "Interview",
};
const ACTIVE_APPLICATIONS = 2;
const PROFILE_VIEWS = 36;

export default function ProDashboardPage() {
  const { matches, loading, error, retry } = useJobMatches();
  const topMatches = (Array.isArray(matches) ? matches : [])
    .filter((match) => match && typeof match === "object")
    .sort((a, b) => (Number(b?.score) || 0) - (Number(a?.score) || 0))
    .slice(0, 3);

  function renderMatches() {
    if (loading) return <LoadingSkeleton count={3} />;
    if (error) return <ErrorBanner message={error} onRetry={retry} />;
    if (topMatches.length === 0) {
      return (
        <EmptyState
          title="No matches yet"
          message="Tune your preferences to get recommendations."
          action={
            <Link
              to="/pro/preferences"
              className="text-sm font-bold text-[#0F766E]"
            >
              Tune preferences
            </Link>
          }
        />
      );
    }
    return topMatches.map((job) => (
      <JobMatchCard
        key={job.id ?? job.jobId ?? `${job.title ?? "match"}-${job.score ?? 0}`}
        job={job}
        badge={<MatchBadge score={job.score ?? job.matchScore ?? 0} />}
        rationale={
          <MatchRationaleBox>
            {job.rationale ??
              job.matchRationale ??
              "Recommended based on your profile."}
          </MatchRationaleBox>
        }
      />
    ));
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#142D4E]">Overview</h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard
          icon={Sparkle}
          label="Top Match Score"
          value={topMatches[0] ? `${topMatches[0].score}%` : "—"}
        />
        <KpiCard
          icon={FileText}
          label="Active Applications"
          value={ACTIVE_APPLICATIONS}
        />
        <KpiCard
          icon={CalendarDays}
          label="Upcoming Interviews"
          value={INTERVIEWS.length}
        />
        <KpiCard icon={Eye} label="Profile Views" value={PROFILE_VIEWS} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <section
          aria-labelledby="matches-title"
          className="space-y-4 lg:col-span-2"
        >
          <h2 id="matches-title" className="text-lg font-bold text-[#142D4E]">
            Top AI job matches
          </h2>
          {renderMatches()}
        </section>
        <div className="space-y-6">
          <InterviewScheduleCard interviews={INTERVIEWS} />
          <ApplicationTimeline application={APPLICATION} />
        </div>
      </div>
    </div>
  );
}
