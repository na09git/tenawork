import { useMemo } from "react";

function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function formatDiffValue(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

export function buildFieldDiffs(before = null, after = null) {
  const b = isPlainObject(before) ? before : {};
  const a = isPlainObject(after) ? after : {};
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));

  return keys.map((key) => {
    const hasBefore = Object.prototype.hasOwnProperty.call(b, key);
    const hasAfter = Object.prototype.hasOwnProperty.call(a, key);
    const beforeVal = b[key];
    const afterVal = a[key];

    let changeType = "unchanged";
    if (!hasBefore && hasAfter) {
      changeType = "added";
    } else if (hasBefore && !hasAfter) {
      changeType = "removed";
    } else if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal)) {
      changeType = "changed";
    }

    return {
      key,
      before: beforeVal,
      after: afterVal,
      changeType,
    };
  });
}

const BADGE_STYLES = {
  changed: "bg-amber-50 text-amber-800 border-amber-200",
  added: "bg-emerald-50 text-emerald-800 border-emerald-200",
  removed: "bg-red-50 text-red-700 border-red-200",
  unchanged: "bg-slate-50 text-slate-500 border-slate-200",
};

export default function DiffViewer({
  before = null,
  after = null,
  showUnchanged = false,
  emptyLabel = "No structured field changes recorded.",
}) {
  const rows = useMemo(() => {
    const all = buildFieldDiffs(before, after);
    return showUnchanged ? all : all.filter((r) => r.changeType !== "unchanged");
  }, [before, after, showUnchanged]);

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 px-3.5 py-2.5 text-xs text-slate-500">
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#E7EFF7] bg-white">
      <div className="grid grid-cols-12 border-b border-[#E7EFF7] bg-[#F5F8FC] px-3 py-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
        <span className="col-span-4">Field</span>
        <span className="col-span-4">Before</span>
        <span className="col-span-4">After</span>
      </div>
      <div className="divide-y divide-[#E7EFF7] text-xs">
        {rows.map((row) => (
          <div
            key={row.key}
            className="grid grid-cols-12 items-start gap-2 px-3 py-2.5"
          >
            <div className="col-span-4 flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-semibold text-[#142D4E]">
              <span className="break-all">{row.key}</span>
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${BADGE_STYLES[row.changeType]}`}
              >
                {row.changeType}
              </span>
            </div>
            <div className="col-span-4 break-all font-mono text-[11px] text-slate-500 line-through">
              {row.changeType === "added" ? "—" : formatDiffValue(row.before)}
            </div>
            <div className="col-span-4 break-all font-mono text-[11px] font-semibold text-[#142D4E]">
              {row.changeType === "removed" ? "—" : formatDiffValue(row.after)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
