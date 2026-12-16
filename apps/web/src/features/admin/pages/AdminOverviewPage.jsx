import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  HelpCircle,
  LayoutDashboard,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Tags,
  Users,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import KpiCard from "@/components/shared/KpiCard.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import AuditLogFeed from "@/features/admin/components/AuditLogFeed.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import { getAdminOverview } from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

function MetricTooltip({ text }) {
  return (
    <span
      title={text}
      aria-label={text}
      tabIndex={0}
      className="inline-flex cursor-help items-center text-slate-400 hover:text-[#142D4E] focus:outline-none focus:ring-2 focus:ring-[#18A999] rounded"
    >
      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

function formatRateValue(metric, unitLabel) {
  if (!metric || metric.percentage === null || metric.percentage === undefined || metric.denominator === 0) {
    return "No data yet";
  }
  return `${metric.percentage}% (${metric.numerator} / ${metric.denominator} ${unitLabel})`;
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SectionHeader({ icon: Icon, title, tooltip, actionTo, actionLabel }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7EFF7] pb-3">
      <div className="flex items-center gap-2">
        <Icon className="h-5 w-5 text-[#18A999]" aria-hidden="true" />
        <h2 className="text-base font-extrabold text-[#142D4E] sm:text-lg">
          {title}
        </h2>
        {tooltip && <MetricTooltip text={tooltip} />}
      </div>
      {actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
        >
          {actionLabel || "Open"}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function isOverviewDatabaseEmpty(sections) {
  if (!sections || typeof sections !== "object") return false;
  const keys = Object.keys(sections);
  if (keys.length === 0) return false;

  for (const key of keys) {
    const sec = sections[key];
    if (!sec || sec.error) continue;
    if (key === "verifications") {
      if (
        sec.queueDepth > 0 ||
        sec.approvedLast90Days > 0 ||
        sec.expiredCount > 0 ||
        sec.expiringSoonCount > 0
      ) {
        return false;
      }
    } else if (key === "users") {
      if (
        sec.totalEmployees > 0 ||
        sec.totalEmployers > 0 ||
        sec.activeSupportPreviews > 0
      ) {
        return false;
      }
    } else if (key === "marketplace") {
      if (
        (sec.fillRateAllTime?.denominator || 0) > 0 ||
        (sec.shortlistRateAllTime?.denominator || 0) > 0
      ) {
        return false;
      }
    } else if (key === "ai") {
      if (sec.publishedConfig || sec.latestSimulation) {
        return false;
      }
    } else if (key === "taxonomy") {
      if (sec.totalTerms > 0) return false;
    } else if (key === "audit") {
      if (Array.isArray(sec.events) && sec.events.length > 0) return false;
    }
  }

  return keys.some((k) => sections[k] && !sections[k].error);
}

export function AdminOverviewView({
  overview = null,
  loading = false,
  error = "",
  onRetry,
  canAccess = () => false,
}) {
  const sections = overview?.sections || {};
  const hasVerifications = Object.prototype.hasOwnProperty.call(sections, "verifications");
  const hasUsers = Object.prototype.hasOwnProperty.call(sections, "users");
  const hasMarketplace = Object.prototype.hasOwnProperty.call(sections, "marketplace");
  const hasAi = Object.prototype.hasOwnProperty.call(sections, "ai");
  const hasTaxonomy = Object.prototype.hasOwnProperty.call(sections, "taxonomy");
  const hasAudit = Object.prototype.hasOwnProperty.call(sections, "audit");

  const brandNewDb = !loading && !error && overview && isOverviewDatabaseEmpty(sections);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDF5F0] px-2.5 py-1 text-xs font-extrabold text-[#0F6E64]">
            <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
            Platform Overview
          </div>
          <h1 className="mt-2 text-2xl font-extrabold text-[#142D4E]">
            TenaWork Operations Summary
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Read-only operational health across the sections your admin role is permitted to view.
            {overview?.generatedAt && (
              <span className="ml-1 text-xs text-slate-400">
                (Updated {formatDateTime(overview.generatedAt)})
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRetry?.(true)}
          disabled={loading}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-white px-3.5 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => onRetry?.(true)} />}

      {loading && !overview && (
        <div className="space-y-4">
          <LoadingSkeleton count={3} />
          <LoadingSkeleton count={2} />
        </div>
      )}

      {brandNewDb && (
        <EmptyState
          title="Platform database has no operational activity yet"
          description="As clinicians, healthcare facilities, credentials, jobs, and audit actions are recorded, real metrics will appear here automatically."
        />
      )}

      {/* 1. Verifications Section (verifications:read) */}
      {hasVerifications && (
        <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            icon={ShieldCheck}
            title="Credential Verifications"
            tooltip="Tracks submitted, in_review, and needs_more_info credentials across professionals and facilities using a 24-hour SLA. Median time covers approved credentials over the last 90 days."
            actionTo={canAccess("verifications:read") ? "/admin/verifications" : null}
            actionLabel="Open verification queue"
          />

          {sections.verifications?.error ? (
            <div className="mt-4">
              <ErrorBanner
                message="Could not load verification metrics."
                onRetry={() => onRetry?.(true)}
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                icon={ShieldCheck}
                label="Verification queue depth"
                value={sections.verifications.queueDepth}
                hint={`Submitted: ${sections.verifications.submittedCount} · In review: ${sections.verifications.inReviewCount} · More info: ${sections.verifications.needsMoreInfoCount}`}
              />
              <KpiCard
                icon={Clock}
                label="Median time to verify (90d)"
                value={
                  sections.verifications.medianTimeToVerifyHours !== null &&
                  sections.verifications.medianTimeToVerifyHours !== undefined
                    ? `${sections.verifications.medianTimeToVerifyHours} hrs`
                    : "No data yet"
                }
                hint={`Approved in last 90 days: ${sections.verifications.approvedLast90Days}`}
              />
              <KpiCard
                icon={AlertTriangle}
                label={`SLA breaches (> ${sections.verifications.slaHours}h)`}
                value={sections.verifications.slaBreaches}
                hint={`Professionals queued: ${sections.verifications.employeeQueued} · Facilities: ${sections.verifications.employerQueued}`}
              />
              <KpiCard
                icon={Activity}
                label={`Expiring <= ${sections.verifications.expiringSoonDays}d / Expired`}
                value={`${sections.verifications.expiringSoonCount} / ${sections.verifications.expiredCount}`}
                hint="Approved licenses near expiry / expired credentials"
              />
            </div>
          )}
        </section>
      )}

      {/* 2. Marketplace Fill & Shortlist Rates (users:read) */}
      {hasMarketplace && (
        <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            icon={Briefcase}
            title="Marketplace Fill & Shortlist Rates"
            tooltip="Fill rate = jobs with >= 1 ACCEPTED application / total jobs. Shortlist rate = (SHORTLISTED + ACCEPTED) / total applications. Suspended employers and suspended professionals are excluded from all denominators and numerators."
            actionTo={canAccess("users:read") ? "/admin/users" : null}
            actionLabel="Manage users & orgs"
          />

          {sections.marketplace?.error ? (
            <div className="mt-4">
              <ErrorBanner
                message="Could not load marketplace metrics."
                onRetry={() => onRetry?.(true)}
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                icon={CheckCircle2}
                label="Fill rate (all-time)"
                value={formatRateValue(sections.marketplace.fillRateAllTime, "jobs")}
                hint={`Excludes suspended employers/clinicians · Active jobs: ${sections.marketplace.activeJobs}`}
              />
              <KpiCard
                icon={CheckCircle2}
                label="Fill rate (last 30 days)"
                value={formatRateValue(sections.marketplace.fillRateLast30Days, "jobs")}
                hint="Jobs created in the last 30 days with >= 1 accepted hire"
              />
              <KpiCard
                icon={Briefcase}
                label="Shortlist rate (all-time)"
                value={formatRateValue(sections.marketplace.shortlistRateAllTime, "apps")}
                hint="Applications reaching SHORTLISTED or ACCEPTED"
              />
              <KpiCard
                icon={Briefcase}
                label="Shortlist rate (last 30 days)"
                value={formatRateValue(sections.marketplace.shortlistRateLast30Days, "apps")}
                hint="Applications submitted in the last 30 days"
              />
            </div>
          )}
        </section>
      )}

      {/* 3. Users & Support Previews (users:read) */}
      {hasUsers && (
        <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            icon={Users}
            title="Users, Orgs & Support Previews"
            tooltip="Aggregate counts of registered professionals, employers, suspended accounts, and currently active (non-ended, non-expired) read-only Support Preview sessions."
            actionTo={canAccess("users:read") ? "/admin/users" : null}
            actionLabel="Open user directory"
          />

          {sections.users?.error ? (
            <div className="mt-4">
              <ErrorBanner
                message="Could not load user directory summary."
                onRetry={() => onRetry?.(true)}
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                icon={Users}
                label="Professionals"
                value={sections.users.totalEmployees}
                hint="Registered clinician accounts"
              />
              <KpiCard
                icon={Briefcase}
                label="Healthcare Employers"
                value={sections.users.totalEmployers}
                hint="Registered facility accounts"
              />
              <KpiCard
                icon={AlertTriangle}
                label="Suspended Accounts"
                value={sections.users.suspendedAccounts}
                hint="Blocked from login, matching, and public listings"
              />
              <KpiCard
                icon={Eye}
                label="Active Support Previews"
                value={sections.users.activeSupportPreviews}
                hint="Open, non-expired read-only sessions"
              />
            </div>
          )}
        </section>
      )}

      {/* 4. AI Governance & Simulation Quality (ai:read) */}
      {hasAi && (
        <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            icon={Cpu}
            title="AI Engine & Simulated Match Quality"
            tooltip="Shows the active published rule configuration and threshold rates from the latest read-only ai_simulation_runs replay (simulation metrics, not live match telemetry)."
            actionTo={canAccess("ai:read") ? "/admin/ai" : null}
            actionLabel="Open AI governance"
          />

          {sections.ai?.error ? (
            <div className="mt-4">
              <ErrorBanner
                message="Could not load AI governance metrics."
                onRetry={() => onRetry?.(true)}
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                icon={Cpu}
                label="Published AI Config"
                value={
                  sections.ai.publishedConfig
                    ? `v${sections.ai.publishedConfig.versionNumber} · ${sections.ai.publishedConfig.modelKey}`
                    : "No data yet"
                }
                hint={sections.ai.publishedConfig?.name || "No published config recorded"}
              />
              <KpiCard
                icon={Activity}
                label="Simulated match quality (latest simulation)"
                value={
                  sections.ai.latestSimulation
                    ? formatRateValue(sections.ai.latestSimulation.above60Rate, "pairs >=60%")
                    : "No data yet"
                }
                hint={
                  sections.ai.latestSimulation
                    ? `Simulated ${formatDateTime(sections.ai.latestSimulation.simulatedAt)} (v${sections.ai.latestSimulation.configVersion})`
                    : "Run a simulation in AI Governance to generate quality metrics"
                }
              />
              <KpiCard
                icon={CheckCircle2}
                label="Strong matches >=80% (latest simulation)"
                value={
                  sections.ai.latestSimulation
                    ? formatRateValue(sections.ai.latestSimulation.above80Rate, "pairs >=80%")
                    : "No data yet"
                }
                hint={
                  sections.ai.latestSimulation
                    ? `Sample evaluated: ${sections.ai.latestSimulation.sampleSize} pairs`
                    : "Simulation snapshot required"
                }
              />
              <KpiCard
                icon={Activity}
                label="Mean simulated score"
                value={
                  sections.ai.latestSimulation?.avgScoreAfter !== null &&
                  sections.ai.latestSimulation?.avgScoreAfter !== undefined
                    ? `${sections.ai.latestSimulation.avgScoreAfter} / 100`
                    : "No data yet"
                }
                hint="Average score across latest simulation snapshot"
              />
            </div>
          )}
        </section>
      )}

      {/* 5. Taxonomy Summary (taxonomy:manage) */}
      {hasTaxonomy && (
        <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            icon={Tags}
            title="Clinical Taxonomy Health"
            tooltip="Total curated specialties, license types, and languages managed across active, deprecated, and merged statuses."
            actionTo={canAccess("taxonomy:manage") ? "/admin/taxonomy" : null}
            actionLabel="Manage taxonomy"
          />

          {sections.taxonomy?.error ? (
            <div className="mt-4">
              <ErrorBanner
                message="Could not load taxonomy counts."
                onRetry={() => onRetry?.(true)}
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard icon={Tags} label="Total terms" value={sections.taxonomy.totalTerms} />
              <KpiCard icon={CheckCircle2} label="Active terms" value={sections.taxonomy.activeTerms} />
              <KpiCard icon={AlertTriangle} label="Deprecated terms" value={sections.taxonomy.deprecatedTerms} />
              <KpiCard icon={Activity} label="Merged terms" value={sections.taxonomy.mergedTerms} />
            </div>
          )}
        </section>
      )}

      {/* 6. Recent Audit Events (audit:read) */}
      {hasAudit && (
        <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <SectionHeader
            icon={ScrollText}
            title="Recent Audit Events"
            tooltip="Latest 10 immutable records from audit_logs (sanitized, read-only)."
            actionTo={canAccess("audit:read") ? "/admin/audit-logs" : null}
            actionLabel="View full audit log"
          />

          <div className="mt-4">
            {sections.audit?.error ? (
              <ErrorBanner
                message="Could not load recent audit events."
                onRetry={() => onRetry?.(true)}
              />
            ) : (
              <AuditLogFeed
                logs={sections.audit?.events || []}
                loading={false}
                error=""
                emptyTitle="No audit events yet"
                emptyMessage="Admin mutations and security events will appear here automatically."
              />
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default function AdminOverviewPage() {
  const { hasPermission } = useAdminPermissions();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminOverview({ refresh: forceRefresh });
      setOverview(data);
    } catch (err) {
      setError(getErrorMessage(err) || "Failed to load admin overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  return (
    <AdminOverviewView
      overview={overview}
      loading={loading}
      error={error}
      onRetry={loadOverview}
      canAccess={hasPermission}
    />
  );
}
