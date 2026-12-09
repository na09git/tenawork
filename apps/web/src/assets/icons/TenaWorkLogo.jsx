export default function TenaWorkLogo({ className = "", title = "TenaWork" }) {
  return (
    <svg
      aria-label={title}
      className={className}
      fill="none"
      role="img"
      viewBox="0 0 160 40"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M15 2h10v13h13v10H25v13H15V25H2V15h13V2Z" fill="#18A999" />
      <text
        x="48"
        y="28"
        fill="#142D4E"
        fontFamily="Manrope, sans-serif"
        fontSize="23"
        fontWeight="700"
      >
        TenaWork
      </text>
    </svg>
  );
}
