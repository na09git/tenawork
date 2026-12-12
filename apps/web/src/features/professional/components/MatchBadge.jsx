import { Sparkle } from "lucide-react";

export default function MatchBadge({ score }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#DDF5F0] px-2.5 py-1.5 text-xs font-bold text-[#0F6E64]">
      <Sparkle className="h-3.5 w-3.5" />
      {score}% match
    </span>
  );
}
