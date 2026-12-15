import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  ChevronDown,
  HelpCircle,
  Mail,
  Search,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

export const HELP_CATEGORIES = [
  { id: "all", label: "All topics" },
  { id: "professional", label: "For professionals" },
  { id: "employer", label: "For employers" },
  { id: "security", label: "Verification & account" },
];

export const HELP_ITEMS = [
  {
    id: "pro-complete-profile",
    category: "professional",
    question: "How do I start receiving AI job matches as a healthcare professional?",
    answer:
      "Sign up with a Professional account and finish all 4 steps in AI Match Tuning (/pro/preferences): clinical credentials, work preferences, compensation & languages, and care priorities. Once your profile reaches 100%, TenaWork ranks active roles using transparent score breakdowns.",
  },
  {
    id: "pro-apply-status",
    category: "professional",
    question: "How do I track whether an institution reviewed my application?",
    answer:
      "Open Applications in your Professional portal to view your live status timeline (Applied, Under Review, Shortlisted, Accepted, or Rejected) along with timestamps and your submitted cover letter.",
  },
  {
    id: "pro-privacy-email",
    category: "professional",
    question: "Who can see my email address and license number?",
    answer:
      "Employers browsing AI matches can view your specialty, experience, work preferences, and verification badge, but your email is only shared when you apply to that employer's job posting, and personal license numbers remain restricted to verification review.",
  },
  {
    id: "emp-institution-profile",
    category: "employer",
    question: "How do I display our hospital or clinic name instead of a personal contact name?",
    answer:
      "Open Institution profile (/employer/profile) from the Employer sidebar and set your official Institution / Company Name, Location, and Institution Type. Saved updates immediately appear across the employer workspace and your active job listings.",
  },
  {
    id: "emp-manage-applicants",
    category: "employer",
    question: "How do employers review applicants, update statuses, or contact candidates?",
    answer:
      "Click the applicant count on Job postings (/employer/jobs) to open the Applicants view, filter by status, inspect candidate dossiers, update application status (Reviewing, Shortlisted, Accepted, or Rejected), or click Contact Candidate to start a direct message.",
  },
  {
    id: "emp-reopen-job",
    category: "employer",
    question: "Can I edit or reopen a closed job posting?",
    answer:
      "Yes. On Job postings (/employer/jobs), switch the filter to Closed or All, open Edit on the role, and set its status back to Open before saving.",
  },
  {
    id: "sec-verification",
    category: "security",
    question: "How does credential and facility verification work?",
    answer:
      "Verify your email with a 6-digit OTP and upload your EFDA / Regional Health Bureau license (for clinicians) or facility operating license and TIN (for employers) on the Verification page. An administrator approves or rejects with feedback notes.",
  },
  {
    id: "sec-password-reset",
    category: "security",
    question: "What should I do if I forget my password?",
    answer:
      "Use the Forgot password link on the Sign in page (/forgot-password) and enter your registered email address. For security, TenaWork always displays a generic confirmation message without revealing whether an email is registered.",
  },
];

export function filterHelpItems(items, category = "all", query = "") {
  const normalizedQuery = query.trim().toLowerCase();
  return items.filter((item) => {
    const matchesCategory = category === "all" || item.category === category;
    const matchesQuery =
      !normalizedQuery ||
      item.question.toLowerCase().includes(normalizedQuery) ||
      item.answer.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesQuery;
  });
}

export default function HelpPage() {
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(HELP_ITEMS[0].id);

  const visibleItems = filterHelpItems(HELP_ITEMS, category, query);

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <header className="rounded-2xl border border-[#E7EFF7] bg-white p-6 shadow-sm sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#DDF5F0]/70 px-3 py-1 text-xs font-bold text-[#0F766E]">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Help Center &amp; FAQ</span>
        </div>
        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#142D4E] sm:text-3xl">
          How can we help you today?
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Guidance for Ethiopian healthcare professionals and hiring institutions on profiles, credential verification, job applications, and candidate matching.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Link
            to="/jobs"
            className="flex items-center gap-3 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3.5 transition hover:border-[#18A999] hover:bg-white"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#DDF5F0] text-[#0F766E]">
              <Stethoscope className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#142D4E]">Browse open roles</p>
              <p className="text-xs text-slate-500">Search clinical jobs</p>
            </div>
          </Link>
          <Link
            to="/register?role=EMPLOYER"
            className="flex items-center gap-3 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3.5 transition hover:border-[#18A999] hover:bg-white"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F0F7] text-[#142D4E]">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#142D4E]">Employer onboarding</p>
              <p className="text-xs text-slate-500">Register a facility</p>
            </div>
          </Link>
          <Link
            to="/forgot-password"
            className="flex items-center gap-3 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3.5 transition hover:border-[#18A999] hover:bg-white"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#DDF5F0] text-[#0F766E]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#142D4E]">Password recovery</p>
              <p className="text-xs text-slate-500">Reset account access</p>
            </div>
          </Link>
        </div>
      </header>

      <section className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="FAQ categories"
            className="flex flex-wrap gap-2"
          >
            {HELP_CATEGORIES.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "bg-[#142D4E] text-white"
                      : "bg-[#F5F8FC] text-slate-600 hover:bg-[#E8F0F7] hover:text-[#142D4E]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <label htmlFor="help-search" className="sr-only">
              Search help topics
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="help-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search help articles..."
              className="h-10 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 pl-9 pr-3 text-xs text-[#142D4E] placeholder:text-slate-400 focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#18A999]/15 sm:text-sm"
            />
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/50 p-6 text-center">
            <p className="text-sm font-bold text-[#142D4E]">No matching help topics</p>
            <p className="mt-1 text-xs text-slate-500">
              Try a different keyword or select All topics.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E7EFF7] border-t border-[#E7EFF7]">
            {visibleItems.map((item) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id}>
                  <h2>
                    <button
                      type="button"
                      id={`help-btn-${item.id}`}
                      aria-expanded={isOpen}
                      aria-controls={`help-panel-${item.id}`}
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-bold text-[#142D4E] transition hover:text-[#0F766E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#18A999] sm:text-base"
                    >
                      <span>{item.question}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#0F766E] transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h2>
                  <div
                    id={`help-panel-${item.id}`}
                    role="region"
                    aria-labelledby={`help-btn-${item.id}`}
                    hidden={!isOpen}
                    className="pb-4 text-xs leading-relaxed text-slate-600 sm:text-sm"
                  >
                    {item.answer}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
        <div>
          <h2 className="text-base font-extrabold text-[#142D4E]">
            Still need assistance?
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            Reach our support team or review TenaWork&apos;s policies.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <Link to="/terms" className="text-[#0F766E] hover:underline">
            Terms of Service
          </Link>
          <Link to="/privacy" className="text-[#0F766E] hover:underline">
            Privacy Policy
          </Link>
          <a
            href="mailto:contact@tenawork.com"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2.5 text-white transition hover:bg-[#142D4E]"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            contact@tenawork.com
          </a>
        </div>
      </section>
    </div>
  );
}
