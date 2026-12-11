import { Mail, Sparkles, UserRound } from "lucide-react";

const steps = [
  {
    icon: UserRound,
    number: "01",
    title: "Tell us what matters",
    copy: "Build your professional profile or describe the role you’re hiring for.",
  },
  {
    icon: Sparkles,
    number: "02",
    title: "See ranked matches",
    copy: "Compare qualifications, workplace preferences and role requirements in one view.",
  },
  {
    icon: Mail,
    number: "03",
    title: "Make the connection",
    copy: "Apply, review a profile or reach out when the match makes sense.",
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="bg-white px-5 py-14 sm:px-8 sm:py-16 lg:px-10"
    >
      <div className="mx-auto max-w-[1270px]">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-teal-800">
          How it works
        </p>
        <h2 className="mt-2 text-[30px] font-extrabold leading-tight text-brand-navy sm:text-[38px]">
          From profiles to better conversations
        </h2>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {steps.map(({ icon: Icon, ...step }) => (
            <article
              key={step.number}
              className="rounded-xl border border-[#d4e2f1] bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-lg bg-[#ddf5f0] text-teal-800">
                  <Icon size={20} />
                </span>
                <span className="text-[10px] font-extrabold tracking-[0.15em] text-teal-800">
                  {step.number}
                </span>
              </div>
              <h3 className="mt-3 text-lg font-extrabold text-brand-navy">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-5 text-slate-600">
                {step.copy}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
