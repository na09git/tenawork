export default function TenaWorkLogo({
  className = "",
  title = "TenaWork",
  showText = false,
  darkText = false,
}) {
  return (
    <span
      aria-label={title}
      className={`inline-flex items-center gap-2.5 ${className}`}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="h-8 w-8 shrink-0"
      >
        <rect x="12" y="2" width="8" height="11" rx="2.5" fill="#142D4E" />

        <rect x="2" y="12" width="11" height="8" rx="2.5" fill="#142D4E" />

        <rect x="17" y="12" width="13" height="8" rx="2.5" fill="#18A999" />

        <rect x="12" y="17" width="8" height="13" rx="2.5" fill="#18A999" />
      </svg>

      {showText && (
        <span
          className={`font-display text-xl font-extrabold tracking-tight ${
            darkText ? "text-white" : "text-[#142D4E]"
          }`}
        >
          TenaWork
        </span>
      )}
    </span>
  );
}
