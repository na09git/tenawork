import { Link } from "react-router-dom";

export default function JobMatchCard({ job, badge, rationale }) {
  return (
    <article className="rounded-xl border border-[#E7EFF7] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-[#142D4E]">{job.title}</h3>
          <p className="mt-1 text-sm font-semibold text-slate-600">{job.hospital}</p>
          <p className="mt-1 text-xs text-slate-500">{job.place} · {job.type} · {job.pay}</p>
        </div>
        {badge}
      </div>
      {rationale}
      <Link to={`/jobs/${job.id}`} className="mt-4 inline-block rounded-lg border border-[#E7EFF7] px-4 py-2 text-sm font-bold text-[#142D4E] hover:border-[#18A999]">
        View job
      </Link>
    </article>
  );
}
