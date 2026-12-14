export default function TenaWorkLogo({
  className = "",
  darkText = false,
}) {
  // On dark backgrounds the navy "T" would disappear, so it turns white too.
  const ink = darkText ? "#FFFFFF" : "#142D4E";

  return (
    <svg
      viewBox="0 0 156 32"
      fill="none"
      role="img"
      aria-label="TenaWork"
      className={`h-8 w-auto shrink-0 ${className}`}
    >
      {/* Stylized "T" icon mark (no background shape: fully transparent) */}
      <rect x="2" y="5" width="24" height="5.5" rx="2.75" fill={ink} />
      <path
        d="M11.25 10.5H16.75V24.25C16.75 25.7688 15.5188 27 14 27C12.4812 27 11.25 25.7688 11.25 24.25V10.5Z"
        fill={ink}
      />
      <path
        d="M19 15.5L23.5 20L19 24.5"
        stroke="#18A999"
        strokeWidth="3.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="20" r="2.75" fill="#18A999" />

      {/* "enaWork" typography */}
      <text
        x="30"
        y="24.5"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        fontSize="23"
        fontWeight="800"
        letterSpacing="-0.6"
      >
        <tspan fill={ink}>ena</tspan>
        <tspan fill="#18A999">Work</tspan>
      </text>
    </svg>
  );
}