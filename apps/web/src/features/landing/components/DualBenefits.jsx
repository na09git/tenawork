import { BriefcaseBusiness, Check, UserRound } from "lucide-react";
import { Link } from "react-router-dom";

const benefits = [
  {
    icon: UserRound,
    title: "For healthcare professionals",
    items: [
      "See roles that fit your credentials and schedule.",
      "Understand why each job was recommended.",
      "Track saved roles and applications together.",
    ],
    action: "Find jobs",
    to: "/jobs",
    solid: true,
  },
  {
    icon: BriefcaseBusiness,
    title: "For healthcare employers",
    items: [
      "Create a role with clear requirements and pay.",
      "Review ranked candidates and their credentials.",
      "Contact people whose preferences fit your team.",
    ],
    action: "Hire talent",
    to: "/register?role=EMPLOYER",
  },
];

export default function DualBenefits() {
  return (
    <section className="bg-[#f4f8fc] px-5 py-14 sm:px-8 sm:py-16 lg:px-10">
      <div className="mx-auto max-w-[1270px]">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-teal-800">
          Built for both sides
        </p>
        <h2 className="mt-2 text-[30px] font-extrabold leading-tight text-brand-navy sm:text-[38px]">
          Better matches start with better information
        </h2>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {benefits.map(({ icon: Icon, ...card }) => (
            <article
              key={card.title}
              className="rounded-xl border border-[#d4e2f1] bg-white p-5"
            >
              <span className="grid size-10 place-items-center rounded-lg bg-[#ddf5f0] text-teal-800">
                <Icon size={20} />
              </span>
              <h3 className="mt-3 text-lg font-extrabold text-brand-navy">
                {card.title}
              </h3>
              <ul className="mt-3 space-y-2.5">
                {card.items.map((item) => (
                  <li
                    key={item}
                    className="flex gap-2.5 text-sm leading-5 text-slate-600"
                  >
                    <Check
                      size={15}
                      className="mt-0.5 shrink-0 text-teal-700"
                    />
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                to={card.to}
                className={`mt-4 inline-flex min-h-10 items-center rounded-lg px-4 text-sm font-extrabold ${card.solid ? "bg-brand-navy text-white hover:bg-slate-800" : "border border-slate-300 text-brand-navy hover:border-brand-navy"}`}
              >
                {card.action}
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
