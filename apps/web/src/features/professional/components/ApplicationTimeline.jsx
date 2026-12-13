import { Check, XCircle } from "lucide-react";

const STEPS = ["Applied", "Under Review", "Shortlisted", "Accepted"];

export default function ApplicationTimeline({ application }) {
  const isRejected =
    application.rejected || application.status === "Rejected";
  const current = STEPS.indexOf(application.status);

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
        <p className="mt-4 rounded-lg bg-[#F5F8FC] p-3 text-sm text-slate-600">
          This application is closed and was not selected to move forward.
        </p>
      ) : (
        <ol className="mt-4">
          {STEPS.map((step, i) => {
            const isAcceptedFinal =
              application.status === "Accepted" && i === STEPS.length - 1;
            const completed = i < current || isAcceptedFinal;
            const active = i === current && !isAcceptedFinal;

            return (
              <li
                key={step}
                aria-current={active || isAcceptedFinal ? "step" : undefined}
                className="relative flex items-center gap-3 pb-5 last:pb-0"
              >
                {i < STEPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-3 top-6 h-full w-px ${i < current ? "bg-[#18A999]" : "bg-[#E7EFF7]"}`}
                  />
                )}
                <span
                  className={`relative flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                    completed
                      ? "border-[#18A999] bg-[#18A999] text-white"
                      : active
                        ? "border-[#18A999] bg-white ring-4 ring-[#E6F7F5]"
                        : "border-[#E7EFF7] bg-white"
                  }`}
                >
                  {completed && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span
                  className={`text-sm ${i <= current ? "font-bold text-[#142D4E]" : "text-slate-400"}`}
                >
                  {step}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
