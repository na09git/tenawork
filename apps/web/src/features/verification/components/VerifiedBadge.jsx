import { ShieldCheck } from "lucide-react";

export default function VerifiedBadge({
  status,
  variant = "professional",
  label,
  size = "sm",
  className = "",
}) {
  if (status !== "approved" && status !== "verified") return null;

  const text =
    label ||
    (variant === "employer" || variant === "facility"
      ? "Verified Facility"
      : "Verified Professional");

  const sizeClass =
    size === "md"
      ? "px-2.5 py-1 text-xs gap-1.5"
      : "px-2 py-0.5 text-[11px] gap-1";

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-[#18A999]/35 bg-[#DDF5F0] font-bold text-[#0F6E64] ${sizeClass} ${className}`}
      title={text}
    >
      <ShieldCheck
        className={size === "md" ? "h-3.5 w-3.5" : "h-3 w-3"}
        aria-hidden="true"
      />
      <span>{text}</span>
    </span>
  );
}
