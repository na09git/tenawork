export default function LoadingSkeleton({ count = 3 }) {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-44 animate-pulse rounded-xl border border-[#E7EFF7] bg-white p-5">
          <div className="h-4 w-1/3 rounded bg-[#E8F0F7]" />
          <div className="mt-4 h-3 w-2/3 rounded bg-[#E8F0F7]" />
          <div className="mt-6 h-16 rounded bg-[#F5F8FC]" />
        </div>
      ))}
    </div>
  );
}
