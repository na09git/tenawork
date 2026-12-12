import { Check } from "lucide-react";

const STEPS = ["Applied", "Under Review", "Interview", "Offer"];

export default function ApplicationTimeline({ application }) {
  const current = STEPS.indexOf(application.status);

  return (
    <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
      <h2 className="font-bold text-[#142D4E]">Application status</h2>
      <p className="mt-1 text-xs text-slate-500">{application.role} · {application.hospital}</p>
      <ol className="mt-4">
        {STEPS.map((step, i) => (
          <li key={step} aria-current={i === current ? "step" : undefined} className="relative flex items-center gap-3 pb-5 last:pb-0">
            {i < STEPS.length - 1 && (
              <span aria-hidden="true" className={`absolute left-3 top-6 h-full w-px ${i < current ? "bg-[#18A999]" : "bg-[#E7EFF7]"}`} />
            )}
            <span className={`relative flex h-6 w-6 items-center justify-center rounded-full border-2 ${i < current ? "border-[#18A999] bg-[#18A999] text-white" : i === current ? "border-[#18A999] bg-white ring-4 ring-[#E6F7F5]" : "border-[#E7EFF7] bg-white"}`}>
              {i < current && <Check className="h-3 w-3" strokeWidth={3} />}
            </span>
            <span className={`text-sm ${i <= current ? "font-bold text-[#142D4E]" : "text-slate-400"}`}>{step}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
