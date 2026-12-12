import { Building2, Target, Users } from "lucide-react";

const METRICS = [
  { icon: Building2, value: "315+", label: "Verified Hospitals" },
  { icon: Users, value: "4,820+", label: "Healthcare Professionals" },
  { icon: Users, value: "1,200+", label: "Clinical Placements" },
  { icon: Target, value: "98.4%", label: "Match Accuracy" },
];

// Repeated so that one group is wider than large screens
const GROUP = [...METRICS, ...METRICS];

function MetricsGroup({ hidden }) {
  return (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0">
      {GROUP.map((item, index) => {
        const Icon = item.icon;
        return (
          <li
            key={index}
            // Screen readers only hear each metric once
            aria-hidden={index >= METRICS.length || undefined}
            className="flex shrink-0 items-center gap-3 whitespace-nowrap px-8 sm:px-12"
          >
            <Icon
              className="h-6 w-6 shrink-0 text-slate-400"
              strokeWidth={1.5}
            />
            <div>
              <strong className="block font-display text-lg font-extrabold leading-tight text-[#142D4E] sm:text-xl">
                {item.value}
              </strong>
              <span className="block text-xs font-medium text-slate-500">
                {item.label}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function MetricsMarquee() {
  return (
    <section
      aria-label="TenaWork network statistics"
      className="overflow-hidden border-b border-[#E7EFF7] bg-[#F5F8FC]/60 py-6"
    >
      <style>{`
        @keyframes metrics-marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .metrics-track {
          animation: metrics-marquee 30s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .metrics-track { animation: none; }
        }
      `}</style>

      <div className="metrics-track flex w-max">
        <MetricsGroup />
        <MetricsGroup hidden />
      </div>
    </section>
  );
}
