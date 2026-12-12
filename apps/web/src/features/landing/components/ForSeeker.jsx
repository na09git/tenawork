import { ArrowRight, Check, Search, Send, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

const STEPS = [
  {
    icon: UserRound,
    title: "Create your profile",
    text: "Sign up and show hospitals your qualifications and experience.",
    points: [
      "Specialty and experience",
      "Licenses and certificates",
      "Preferred location and work type",
    ],
  },
  {
    icon: Search,
    title: "Find matched roles",
    text: "Browse verified openings and see which ones suit you best.",
    points: [
      "Search by role or location",
      "Compare match scores",
      "Review role requirements",
    ],
  },
  {
    icon: Send,
    title: "Apply and track",
    text: "Send your application and follow its progress in one place.",
    points: [
      "Apply with your profile",
      "Check application status",
      "Respond to interview invitations",
    ],
  },
];

export default function ForSeekers() {
  return (
    <section
      aria-labelledby="for-seekers-title"
      className="bg-[#F5F8FC] px-5 py-16 sm:px-8 lg:px-12 lg:py-24"
    >
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2
              id="for-seekers-title"
              className="font-display text-3xl font-extrabold tracking-tight text-[#142D4E] sm:text-4xl"
            >
              For opportunity seekers
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#243247]/80 sm:text-lg">
              Go from sign-up to your next clinical role in three steps.
            </p>
          </div>

          <Link
            to="/register"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#18A999] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#149385] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#142D4E]"
          >
            Create your profile
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <ol className="mt-12 grid gap-10 lg:grid-cols-3 lg:gap-8">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const isLast = index === STEPS.length - 1;
            return (
              <li key={step.title} className="flex flex-col">
                {/* Step marker with connector line on desktop */}
                <div className="flex items-center gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#142D4E] font-display text-base font-bold text-white ring-4 ring-[#E6F7F5]">
                    {index + 1}
                  </span>
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="hidden h-px flex-1 bg-[#18A999]/40 lg:block"
                    />
                  )}
                </div>

                <div className="mt-6 flex-1 rounded-2xl border border-[#E7EFF7] bg-white p-6">
                  <Icon className="h-7 w-7 text-[#18A999]" strokeWidth={1.75} />
                  <h3 className="mt-4 font-display text-xl font-bold text-[#142D4E]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#243247]/80">
                    {step.text}
                  </p>

                  <ul className="mt-5 space-y-3 border-t border-[#E7EFF7] pt-5">
                    {step.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-center gap-2.5 text-sm text-[#243247]"
                      >
                        <Check className="h-4 w-4 shrink-0 text-[#18A999]" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
