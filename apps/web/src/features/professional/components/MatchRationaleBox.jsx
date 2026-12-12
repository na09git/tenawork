export default function MatchRationaleBox({ children }) {
  return (
    <div className="mt-4 rounded-lg bg-[#F5F8FC] p-3">
      <p className="text-xs font-bold text-[#0F6E64]">Why this matches</p>
      <p className="mt-1 text-sm text-[#243247]">{children}</p>
    </div>
  );
}
