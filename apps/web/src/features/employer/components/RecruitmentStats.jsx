import { Briefcase, Calendar, Sparkle, Users } from "lucide-react";
import KpiCard from "@/components/shared/KpiCard.jsx";

export default function RecruitmentStats({
  totalJobs = 0,
  totalApplicants = 0,
  matchesCount = 0,
  matchesLoading = false,
  matchesError = null,
  hasLatestJob = false,
}) {
  let aiMatchesValue = 0;
  let aiMatchesHint = "Post a job to see matches";

  if (hasLatestJob) {
    if (matchesLoading) {
      aiMatchesValue = "Loading...";
      aiMatchesHint = "Checking latest role";
    } else if (matchesError) {
      aiMatchesValue = "Unavailable";
      aiMatchesHint = "Could not load matches";
    } else {
      aiMatchesValue = matchesCount;
      aiMatchesHint = "Top matches for latest role";
    }
  }

  return (
    <section
      aria-label="Recruitment overview metrics"
      className="grid grid-cols-2 gap-4 lg:grid-cols-4"
    >
      <KpiCard
        icon={Briefcase}
        label="Active jobs"
        value={totalJobs}
        hint={totalJobs > 0 ? "Accepting applications" : "No open roles yet"}
      />
      <KpiCard
        icon={Users}
        label="Applicants"
        value={totalApplicants}
        hint="Across all active roles"
      />
      <KpiCard
        icon={Sparkle}
        label="AI matches"
        value={aiMatchesValue}
        hint={aiMatchesHint}
      />
      <KpiCard
        icon={Calendar}
        label="Interviews"
        value="Not available yet"
        hint="Scheduling coming soon"
      />
    </section>
  );
}
