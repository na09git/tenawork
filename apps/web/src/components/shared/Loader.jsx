export default function Loader({ overlay = false }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={overlay
        ? "fixed inset-0 z-[100] flex items-center justify-center bg-[#F5F8FC]/75 backdrop-blur-[2px]"
        : "flex min-h-48 items-center justify-center"}
    >
      <div className="flex items-center gap-3 rounded-xl border border-[#E7EFF7] bg-white px-5 py-4 text-sm font-semibold text-[#142D4E] shadow-sm">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#18A999]/25 border-t-[#18A999]" aria-hidden="true" />
        Loading…
      </div>
    </div>
  );
}
