import { AlertTriangle, ArrowLeft, FileText } from "lucide-react";
import { Link } from "react-router-dom";

export default function LegalDocumentLayout({
  title,
  subtitle,
  lastUpdated,
  sections = [],
  siblingLink,
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
        {siblingLink && (
          <Link
            to={siblingLink.to}
            className="text-xs font-semibold text-[#0F766E] hover:underline"
          >
            {siblingLink.label}
          </Link>
        )}
      </div>

      <header className="rounded-2xl border border-[#E7EFF7] bg-white p-6 shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#F5F8FC] px-3 py-1 text-xs font-bold text-[#0F766E]">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{lastUpdated}</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{subtitle}</p>
      </header>

      <aside
        role="note"
        aria-label="Pre-launch legal review notice"
        className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-5 py-4 text-sm text-amber-950"
      >
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
          aria-hidden="true"
        />
        <div>
          <p className="font-bold">
            Draft placeholder policy — requires legal review before production launch
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-900 sm:text-sm">
            The sections below describe TenaWork&apos;s intended platform rules and data handling practices and must be reviewed and approved by legal counsel prior to public launch.
          </p>
        </div>
      </aside>

      <div className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-6 shadow-sm sm:p-8">
        {sections.map((section, idx) => (
          <section
            key={section.heading}
            className={idx > 0 ? "border-t border-[#E7EFF7] pt-5" : ""}
          >
            <h2 className="font-display text-lg font-extrabold text-[#142D4E]">
              {section.heading}
            </h2>
            <div className="mt-2 space-y-2 text-sm leading-relaxed text-slate-600">
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </section>
        ))}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F5F8FC] p-4 text-xs text-slate-600 sm:text-sm">
          <span>
            Questions about this document? Contact{" "}
            <a
              href="mailto:contact@tenawork.com"
              className="font-semibold text-[#0F766E] hover:underline"
            >
              contact@tenawork.com
            </a>
            .
          </span>
          <Link
            to="/help"
            className="font-semibold text-[#0F766E] hover:underline"
          >
            Visit Help &amp; FAQ
          </Link>
        </div>
      </div>
    </div>
  );
}
