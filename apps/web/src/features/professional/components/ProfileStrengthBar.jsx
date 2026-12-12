import { Link } from "react-router-dom";

export default function ProfileStrengthBar({ value = 0 }) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));

  return (
    <Link
      to="/pro/preferences"
      aria-label={`Profile strength ${percent}%. Update your preferences`}
      className="flex items-center gap-3 rounded-lg border border-[#E7EFF7] px-3 py-1.5 transition hover:border-[#18A999]"
    >
      <span className="hidden md:block">
        <span className="block text-[11px] font-medium text-slate-500">
          Profile strength
        </span>
        <span className="mt-1 block h-1.5 w-28 overflow-hidden rounded-full bg-[#E8F0F7]">
          <span
            className="block h-full rounded-full bg-[#18A999] transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </span>
      </span>
      <span className="text-sm font-bold text-[#0F766E]">{percent}%</span>
    </Link>
  );
}
