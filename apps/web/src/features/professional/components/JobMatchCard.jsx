import { formatSalaryRange } from "@/utils/formatCurrency";

export default function JobMatchCard({ job, badge, rationale }) {
  const companyName = job.company_name || "Healthcare employer";
  const location = job.city || job.location || "Location not specified";
  const workType = job.work_type || "Work type not specified";
  const salary = formatSalaryRange(job.salary_min, job.salary_max);

  return (
    <article className="flex flex-col rounded-xl border border-[#E7EFF7] bg-white p-5">
      <div>{badge}</div>
      <h3 className="mt-3 text-base font-bold text-[#142D4E]">{job.title}</h3>
      <p className="mt-1 text-sm font-semibold text-slate-600">
        {companyName}
      </p>
      <p className="mt-2 text-xs text-slate-500">
        {location} · {workType}
      </p>
      <p className="mt-0.5 text-xs text-slate-500">{salary}</p>
      <div className="mt-auto pt-1">{rationale}</div>
    </article>
  );
}
