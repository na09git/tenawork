import { Check, XCircle } from "lucide-react";

const STEPS = [
  { label: "Applied", apiStatus: "PENDING" },
  { label: "Under Review", apiStatus: "REVIEWING" },
  { label: "Shortlisted", apiStatus: "SHORTLISTED" },
  { label: "Accepted", apiStatus: "ACCEPTED" },
];

export function formatTimelineTimestamp(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getStepTimestamp(application, apiStatus, isCurrentOrPast, isCurrent) {
  const history = Array.isArray(application?.statusHistory)
    ? application.statusHistory
    : [];

  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (String(history[i]?.status || "").toUpperCase() === apiStatus) {
      return history[i]?.changedAt || null;
    }
  }

  if (apiStatus === "PENDING") {
    return application?.dateApplied || null;
  }
  if (isCurrent && isCurrentOrPast) {
    return application?.updatedAt || null;
  }
  return null;
}

export default function ApplicationTimeline({ application }) {
  const isRejected =
    application.rejected || application.status === "Rejected";
  const current = STEPS.findIndex((s) => s.label === application.status);
  const rejectedTimestamp = isRejected
    ? getStepTimestamp(application, "REJECTED", true, true)
    : null;

  return (
    <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-[#142D4E]">Application status</h2>
          <p className="mt-1 text-xs text-slate-500">
            {application.role} · {application.hospital}
          </p>
        </div>
        {isRejected && (
          <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
            <XCircle className="h-3.5 w-3.5" />
            Rejected
          </span>
        )}
      </div>

      {isRejected ? (
        <div className="mt-4 space-y-2 rounded-lg bg-[#F5F8FC] p-3 text-sm text-slate-600">
          <p>This application is closed and was not selected to move forward.</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            {application.dateApplied && (
              <span>Applied {formatTimelineTimestamp(application.dateApplied)}</span>
            )}
            {rejectedTimestamp && (
              <span>Updated {formatTimelineTimestamp(rejectedTimestamp)}</span>
            )}
          </div>
        </div>
      ) : (
        <ol className="mt-4">
          {STEPS.map((step, i) => {
            const isAcceptedFinal =
              application.status === "Accepted" && i === STEPS.length - 1;
            const completed = i < current || isAcceptedFinal;
            const active = i === current && !isAcceptedFinal;
            const isReached = i <= current;
            const rawTimestamp = getStepTimestamp(
              application,
              step.apiStatus,
              isReached,
              i === current,
            );
            const timestampLabel = isReached
              ? formatTimelineTimestamp(rawTimestamp)
              : "";

            return (
              <li
                key={step.label}
                aria-current={active || isAcceptedFinal ? "step" : undefined}
                className="relative flex items-start gap-3 pb-5 last:pb-0"
              >
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-3 top-6 h-full w-px ${i < current ? "bg-[#18A999]" : "bg-[#E7EFF7]"}`}
                  />
                )}
                <span
                  className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    completed
                      ? "border-[#18A999] bg-[#18A999] text-white"
                      : active
                        ? "border-[#18A999] bg-white ring-4 ring-[#E6F7F5]"
                        : "border-[#E7EFF7] bg-white"
                  }`}
                >
                  {completed && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <div className="min-w-0 pt-0.5">
                  <span
                    className={`block text-sm ${isReached ? "font-bold text-[#142D4E]" : "text-slate-400"}`}
                  >
                    {step.label}
                  </span>
                  {timestampLabel && (
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      {timestampLabel}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
