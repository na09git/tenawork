const BREAKDOWN_META = [
  { key: "location", label: "Location", max: 25 },
  { key: "work_type", label: "Work type", max: 10 },
  { key: "work_mode", label: "Work mode", max: 10 },
  { key: "salary", label: "Salary", max: 20 },
  { key: "institution_type", label: "Institution", max: 10 },
  { key: "languages", label: "Languages", max: 10 },
  { key: "health_priorities", label: "Care priorities", max: 10 },
  { key: "culture", label: "Culture", max: 5 },
  { key: "free_text_bonus", label: "Bio keywords", max: 5 },
];

function formatPoints(value) {
  const num = Number(value);
  return Number.isInteger(num) ? num : Number(num.toFixed(1));
}

export function buildMatchReasons(breakdown, weights = null) {
  if (!breakdown || typeof breakdown !== "object") {
    return [];
  }

  return BREAKDOWN_META.filter(({ key }) => Number(breakdown[key]) > 0).map(
    ({ key, label, max }) => {
      const configuredMax =
        weights && weights[key] !== undefined && weights[key] !== null
          ? Number(weights[key])
          : max;
      return `${label} ${formatPoints(breakdown[key])}/${formatPoints(configuredMax)}`;
    },
  );
}

export default function MatchRationaleBox({ breakdown, weights = null, children }) {
  const reasons = buildMatchReasons(breakdown, weights);

  return (
    <div className="mt-4 rounded-lg bg-[#F5F8FC] p-3">
      <p className="text-xs font-bold text-[#0F6E64]">Match breakdown</p>
      {reasons.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {reasons.map((reason) => (
            <li
              key={reason}
              className="rounded-md border border-[#E7EFF7] bg-white px-2 py-1 text-xs font-medium text-[#243247]"
            >
              {reason}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-slate-500">
          {children || "No strong preference overlap yet."}
        </p>
      )}
    </div>
  );
}
