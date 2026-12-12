export default function EmptyState({ title, message, action }) {
  return (
    <div className="rounded-xl border border-dashed border-[#C9D8E8] bg-white p-8 text-center">
      <p className="font-bold text-[#142D4E]">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
