export default function KpiCard({ icon: Icon, label, value, hint }) {
  const isTextPlaceholder = typeof value === "string" && value.length > 6;

  return (
    <div className="rounded-xl border border-[#E7EFF7] bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500 sm:text-sm">
          {label}
        </p>
        <Icon className="h-5 w-5 shrink-0 text-[#18A999]" />
      </div>
      <p
        className={
          isTextPlaceholder
            ? "mt-2 text-base font-bold text-slate-500 sm:text-lg"
            : "mt-2 text-2xl font-extrabold text-[#142D4E] sm:text-3xl"
        }
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
