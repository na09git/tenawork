// MetricsMarque.jsx
import { Building2, Briefcase, CheckCircle2, Users } from "lucide-react";

const ICON_MAP = {
  hospitals: Building2,
  professionals: Users,
  placements: CheckCircle2,
  jobs: Briefcase,
};

export default function MetricsMarquee({ items = [] }) {
  if (!items.length) return null;

  // Repeat 4x so half the track (2x) easily spans wide desktop screens with zero blank gaps
  const trackItems = [...items, ...items, ...items, ...items];

  return (
    <div className="relative w-full overflow-hidden border-b border-[#E7EFF7] bg-white py-5">
      <style>{`
        @keyframes marquee-rtl {
          0% { transform: translate3d(0%, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        .animate-marquee-rtl {
          display: flex;
          width: max-content;
          animation: marquee-rtl 32s linear infinite;
        }
      `}</style>

      {/* Soft edge fade masks */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent" />

      <div className="animate-marquee-rtl flex items-center">
        {trackItems.map((item, idx) => {
          const Icon = item.icon || ICON_MAP[item.key] || Building2;
          return (
            <div
              key={`${item.label}-${idx}`}
              className="mr-12 flex shrink-0 items-center gap-3.5 px-2"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F7F5] text-[#18A999]">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-lg font-extrabold leading-none text-[#142D4E]">
                  {item.value}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {item.label}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
