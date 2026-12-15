import { Link } from "react-router-dom";

export default function ActiveJobRow({ job }) {
  const locationText = job.city || job.location || "Location not specified";
  const metaParts = [locationText, job.work_type].filter(Boolean);
  const applicantCount = Number(job.applicant_count) || 0;
  const isOpen = job.is_active !== false;

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-[#142D4E]">{job.title}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {metaParts.join(" · ")}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className="text-right">
          <span
            className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${
              isOpen
                ? "bg-[#E8F0F7] text-[#142D4E]"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {isOpen ? "Open" : "Closed"}
          </span>
          <Link
            to={`/employer/jobs/${job.id}/applications`}
            className="mt-1 block text-xs font-semibold text-[#0F766E] hover:underline"
          >
            {applicantCount} {applicantCount === 1 ? "applicant" : "applicants"}
          </Link>
        </div>

        <Link
          to={`/employer/jobs/${job.id}/edit`}
          className="rounded-lg border border-[#E7EFF7] bg-white px-3 py-1.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999]"
        >
          Edit job
        </Link>
      </div>
    </li>
  );
}
