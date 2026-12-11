import { Check, Sparkles } from "lucide-react";

export default function AiEngineSection() {
  return (
    <section className="bg-brand-navy px-5 py-14 text-white sm:px-8 sm:py-16 lg:px-10">
      <div className="mx-auto grid max-w-[1270px] items-center gap-8 md:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#70dfce]">
            Explainable matching
          </p>
          <h2 className="mt-2 text-[32px] font-extrabold leading-tight sm:text-[40px]">
            See why it’s a match
          </h2>
          <p className="mt-3 max-w-[650px] text-base leading-6 text-slate-300">
            TenaWork compares the needs and preferences on both sides. Each
            recommendation shows the factors behind its score, so people can
            make the final decision.
          </p>
        </div>
        <article className="rounded-xl border border-slate-200 bg-white p-5 text-brand-navy shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-extrabold">ICU Registered Nurse</h3>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#ddf5f0] px-2.5 py-1.5 text-xs font-extrabold text-teal-800">
              <Sparkles size={14} /> 98% match
            </span>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li className="flex gap-2">
              <Check size={15} className="mt-0.5 text-teal-700" />5 years of
              adult ICU experience
            </li>
            <li className="flex gap-2">
              <Check size={15} className="mt-0.5 text-teal-700" />
              Preferred day shifts and location
            </li>
            <li className="flex gap-2">
              <Check size={15} className="mt-0.5 text-teal-700" />
              Salary range meets stated preference
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
}
