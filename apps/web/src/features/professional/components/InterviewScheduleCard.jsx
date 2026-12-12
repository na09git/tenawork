import { CalendarDays } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";

export default function InterviewScheduleCard({ interviews }) {
  return (
    <section className="rounded-xl border border-[#E7EFF7] bg-white p-5">
      <h2 className="font-bold text-[#142D4E]">Upcoming interviews</h2>
      {interviews.length === 0 ? (
        <div className="mt-3">
          <EmptyState title="No interviews yet" message="Invitations will appear here." />
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-[#E7EFF7]">
          {interviews.map((item) => (
            <li key={item.id} className="flex gap-3 py-3">
              <CalendarDays className="h-5 w-5 shrink-0 text-[#18A999]" />
              <div>
                <p className="text-sm font-bold text-[#142D4E]">{item.role}</p>
                <p className="text-xs text-slate-500">{item.hospital}</p>
                <p className="mt-1 text-xs font-semibold text-[#0F6E64]">{item.when}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
