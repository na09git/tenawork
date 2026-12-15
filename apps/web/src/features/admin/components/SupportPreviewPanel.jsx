import { useCallback, useEffect, useState } from "react";
import { Lock, MessageSquare } from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import ImpersonationBanner from "@/features/admin/components/shared/ImpersonationBanner.jsx";
import { getSupportPreview } from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

export const SUPPORT_PREVIEW_SECTIONS = [
  { key: "overview", label: "Overview" },
  { key: "profile", label: "Profile" },
  { key: "verification", label: "Verification" },
  { key: "jobs", label: "Jobs" },
  { key: "applications", label: "Applications" },
  { key: "matches", label: "Matches" },
];

export default function SupportPreviewPanel({ session, onExit, onExpired }) {
  const [section, setSection] = useState("overview");
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSection = useCallback(
    async (nextSection) => {
      if (!session?.sessionId) return;
      setLoading(true);
      setError("");
      try {
        const res = await getSupportPreview(session.sessionId, nextSection);
        setPayload(res);
      } catch (err) {
        if (err?.response?.status === 410) {
          onExpired?.();
          return;
        }
        setError(getErrorMessage(err) || "Failed to load Support Preview section.");
      } finally {
        setLoading(false);
      }
    },
    [session?.sessionId, onExpired],
  );

  useEffect(() => {
    setSection("overview");
  }, [session?.sessionId]);

  useEffect(() => {
    loadSection(section);
  }, [section, loadSection]);

  if (!session) return null;

  const previewData = payload?.data || {};

  return (
    <div className="space-y-4 rounded-2xl border-2 border-amber-300 bg-white p-4 shadow-sm sm:p-5">
      <ImpersonationBanner
        active
        targetName={session.targetName}
        targetRole={session.targetRole}
        expiresAt={session.expiresAt}
        onExit={onExit}
        onExpire={onExpired}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7EFF7] pb-3">
        <div
          role="tablist"
          aria-label="Support preview sections"
          className="flex flex-wrap gap-1.5"
        >
          {SUPPORT_PREVIEW_SECTIONS.map((tab) => {
            const active = section === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSection(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#142D4E] text-white"
                    : "border border-[#E7EFF7] bg-[#F5F8FC] text-slate-600 hover:text-[#142D4E]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 font-semibold text-[#142D4E]">
            <MessageSquare className="h-3.5 w-3.5 text-[#18A999]" aria-hidden="true" />
            Conversations: {payload?.conversationCount ?? 0} (contents hidden)
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Read-only snapshot
          </span>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton count={2} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={() => loadSection(section)} />
      ) : (
        <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-4 text-xs">
          {section === "overview" && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg bg-white p-3">
                <p className="text-slate-400">Account</p>
                <p className="mt-1 font-bold text-[#142D4E]">
                  {previewData.account?.companyName ||
                    previewData.account?.fullName ||
                    previewData.account?.email}
                </p>
                <p className="text-[11px] text-slate-500">
                  {previewData.account?.role} ·{" "}
                  {previewData.account?.isSuspended ? "Suspended" : "Active"}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3">
                <p className="text-slate-400">Verification status</p>
                <p className="mt-1 font-bold text-[#142D4E]">
                  {previewData.verificationStatus || "unverified"}
                </p>
              </div>
              <div className="rounded-lg bg-white p-3">
                <p className="text-slate-400">Billing (read-only)</p>
                <p className="mt-1 font-bold text-[#142D4E]">
                  Free / No active billing plan (not configured)
                </p>
              </div>
              <div className="rounded-lg bg-white p-3">
                <p className="text-slate-400">Activity counts</p>
                <p className="mt-1 font-bold text-[#142D4E]">
                  {session.targetRole === "EMPLOYER"
                    ? `${previewData.counts?.activeJobs ?? 0} active jobs · ${
                        previewData.counts?.applicationsCount ?? 0
                      } applicants`
                    : `${previewData.counts?.applicationsCount ?? 0} applications · ${
                        previewData.counts?.savedJobsCount ?? 0
                      } saved`}
                </p>
              </div>
            </div>
          )}

          {section === "profile" && (
            <dl className="grid gap-3 rounded-lg bg-white p-4 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(previewData).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-semibold uppercase text-slate-400">{k}</dt>
                  <dd className="mt-0.5 font-semibold text-[#142D4E]">
                    {Array.isArray(v)
                      ? v.join(", ") || "—"
                      : v === null || v === undefined || v === ""
                        ? "—"
                        : String(v)}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {section === "verification" && (
            <div className="space-y-2 rounded-lg bg-white p-4">
              <p>
                <strong className="text-[#142D4E]">Status:</strong>{" "}
                {previewData.verificationStatus || "unverified"}
              </p>
              <p>
                <strong className="text-[#142D4E]">Email verified:</strong>{" "}
                {previewData.isEmailVerified ? "Yes" : "No"}
              </p>
              <p>
                <strong className="text-[#142D4E]">Documents on file:</strong> License{" "}
                {previewData.hasLicenseDocument ? "Yes" : "No"}
                {session.targetRole === "EMPLOYEE"
                  ? ` · Degree ${previewData.hasDegreeDocument ? "Yes" : "No"}`
                  : ""}
              </p>
              {previewData.verificationNotes && (
                <p>
                  <strong className="text-[#142D4E]">Reviewer notes:</strong>{" "}
                  {previewData.verificationNotes}
                </p>
              )}
              <p className="text-[11px] text-slate-400">
                License numbers and document paths are redacted in Support Preview.
              </p>
            </div>
          )}

          {(section === "jobs" ||
            section === "applications" ||
            section === "matches") && (
            <div className="space-y-2">
              {previewData.note && (
                <p className="text-[11px] font-medium text-slate-500">
                  {previewData.note}
                </p>
              )}
              {!Array.isArray(previewData.items) ||
              previewData.items.length === 0 ? (
                <p className="rounded-lg bg-white p-4 text-center text-slate-500">
                  No records in this section.
                </p>
              ) : (
                <ul className="divide-y divide-[#E7EFF7] rounded-lg bg-white">
                  {previewData.items.map((item, idx) => (
                    <li
                      key={item.id || idx}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                    >
                      <div>
                        <p className="font-bold text-[#142D4E]">
                          {item.title || item.job_title || "Record"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {[
                            item.company_name,
                            item.applicant_name,
                            item.city || item.location,
                            item.work_type,
                            item.work_mode,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      {(item.status || item.is_active !== undefined) && (
                        <span className="rounded-full bg-[#E8F0F7] px-2.5 py-0.5 text-[11px] font-bold text-[#142D4E]">
                          {item.status || (item.is_active ? "Open" : "Closed")}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
