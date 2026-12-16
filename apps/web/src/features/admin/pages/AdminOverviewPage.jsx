import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import { getAdminOverview } from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

const NO_DATA = "No data yet";
const has = (v) => v !== null && v !== undefined;
const num = (v) => (has(v) ? Number(v).toLocaleString() : "—");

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

function Panel({
  title,
  tooltip,
  to,
  linkLabel,
  failed,
  failMessage,
  onRetry,
  className = "",
  children,
}) {
  return (
    <section
      className={`min-w-0 rounded-lg border border-slate-200 bg-white ${className}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
        <div className="flex items-center gap-1.5">
          <h2 className="text-sm font-semibold text-[#142D4E]">{title}</h2>
          {tooltip && (
            <span
              title={tooltip}
              aria-label={tooltip}
              tabIndex={0}
              className="rounded text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#18A999]"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
        </div>
        {to && (
          <Link
            to={to}
            className="text-xs font-semibold text-[#0F766E] hover:underline"
          >
            {linkLabel}
          </Link>
        )}
      </header>
      <div className="p-5">
        {failed ? (
          <ErrorBanner message={failMessage} onRetry={onRetry} />
        ) : (
          children()
        )}
      </div>
    </section>
  );
}

function Stat({ label, value, note, alert = false }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd
        className={`mt-1 text-2xl font-semibold tabular-nums ${alert ? "text-red-700" : "text-[#142D4E]"}`}
      >
        {value}
      </dd>
      {note && <dd className="mt-0.5 text-xs text-slate-500">{note}</dd>}
    </div>
  );
}

function Rows({ items }) {
  return (
    <dl className="divide-y divide-slate-100">
      {items.map(([label, value, note]) => (
        <div
          key={label}
          className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
        >
          <dt className="text-sm text-slate-600">
            {label}
            {note && (
              <span className="block text-xs text-slate-400">{note}</span>
            )}
          </dt>
          <dd className="text-right text-sm font-semibold tabular-nums text-[#142D4E]">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Rate({ label, metric, unit }) {
  const empty = !metric || !has(metric.percentage) || metric.denominator === 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-slate-600">{label}</span>
        <span className="text-sm font-semibold tabular-nums text-[#142D4E]">
          {empty ? NO_DATA : `${metric.percentage}%`}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[#18A999]"
          style={{ width: `${empty ? 0 : Math.min(metric.percentage, 100)}%` }}
        />
      </div>
      {!empty && (
        <p className="mt-1 text-xs text-slate-400">
          {num(metric.numerator)} of {num(metric.denominator)} {unit}
        </p>
      )}
    </div>
  );
}

function QueueBar({ data }) {
  const parts = [
    ["Submitted", data.submittedCount, "bg-[#142D4E]"],
    ["In review", data.inReviewCount, "bg-[#18A999]"],
    ["Needs more info", data.needsMoreInfoCount, "bg-amber-400"],
  ];
  const total = parts.reduce((sum, [, v]) => sum + (v || 0), 0);
  return (
    <div>
      <div
        className="flex h-2.5 overflow-hidden rounded-full bg-slate-100"
        aria-hidden="true"
      >
        {total > 0 &&
          parts.map(([label, v, color]) => (
            <div
              key={label}
              className={color}
              style={{ width: `${((v || 0) / total) * 100}%` }}
            />
          ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
        {parts.map(([label, v, color]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${color}`}
              aria-hidden="true"
            />
            {label}{" "}
            <strong className="tabular-nums text-[#142D4E]">{num(v)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function getAttentionItems({ verifications: v, users: u }) {
  const items = [];
  if (v && !v.error) {
    const to = "/admin/verifications";
    const perm = "verifications:read";
    if (v.slaBreaches > 0)
      items.push({
        text: `${num(v.slaBreaches)} credentials past the ${v.slaHours}h SLA`,
        urgent: true,
        to,
        perm,
      });
    if (v.expiredCount > 0)
      items.push({
        text: `${num(v.expiredCount)} expired credentials`,
        urgent: true,
        to,
        perm,
      });
    if (v.expiringSoonCount > 0)
      items.push({
        text: `${num(v.expiringSoonCount)} licenses expiring within ${v.expiringSoonDays} days`,
        to,
        perm,
      });
  }
  if (u && !u.error && u.suspendedAccounts > 0)
    items.push({
      text: `${num(u.suspendedAccounts)} suspended accounts`,
      to: "/admin/users",
      perm: "users:read",
    });
  return items;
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
      )
        return false;
    } else if (key === "users") {
      if (
        sec.totalEmployees > 0 ||
        sec.totalEmployers > 0 ||
        sec.activeSupportPreviews > 0
      )
        return false;
    } else if (key === "marketplace") {
      if (
        (sec.fillRateAllTime?.denominator || 0) > 0 ||
        (sec.shortlistRateAllTime?.denominator || 0) > 0
      )
        return false;
    } else if (key === "ai") {
      if (sec.publishedConfig || sec.latestSimulation) return false;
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
  const { verifications, marketplace, users, ai, taxonomy } = sections;
  const retry = () => onRetry?.(true);
  const link = (perm, to) => (canAccess(perm) ? to : null);
  const brandNewDb =
    !loading && !error && overview && isOverviewDatabaseEmpty(sections);
  const attention = getAttentionItems(sections);
  const canSummarize =
    (verifications && !verifications.error) || (users && !users.error);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#142D4E]">
            Operations overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            TenaWork platform health for the areas your role can view.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {overview?.generatedAt && (
            <span className="text-xs text-slate-500">
              Updated {formatDateTime(overview.generatedAt)}
            </span>
          )}
          <button
            type="button"
            onClick={retry}
            disabled={loading}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-[#142D4E] hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#18A999] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "motion-safe:animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </header>

      {error && <ErrorBanner message={error} onRetry={retry} />}

      {loading && !overview && (
        <div className="space-y-4">
          <LoadingSkeleton count={3} />
          <LoadingSkeleton count={2} />
        </div>
      )}

      {brandNewDb && (
        <EmptyState
          title="Platform database has no operational activity yet"
          description="As clinicians, healthcare facilities, credentials, and jobs are recorded, real metrics will appear here automatically."
        />
      )}

      {canSummarize &&
        !brandNewDb &&
        (attention.length > 0 ? (
          <section
            aria-label="Needs attention"
            className="rounded-lg border border-slate-200 bg-white"
          >
            <h2 className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-[#142D4E]">
              Needs attention
            </h2>
            <ul className="divide-y divide-slate-100">
              {attention.map((item) => (
                <li
                  key={item.text}
                  className="flex items-center gap-3 px-5 py-2.5 text-sm"
                >
                  <AlertTriangle
                    className={`h-4 w-4 shrink-0 ${item.urgent ? "text-red-600" : "text-amber-500"}`}
                    aria-hidden="true"
                  />
                  <span className="flex-1 text-slate-700">{item.text}</span>
                  {canAccess(item.perm) && (
                    <Link
                      to={item.to}
                      className="text-xs font-semibold text-[#0F766E] hover:underline"
                    >
                      Review
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm text-slate-600">
            <CheckCircle2
              className="h-4 w-4 text-[#18A999]"
              aria-hidden="true"
            />
            No credential or account issues need attention.
          </p>
        ))}

      <div className="grid gap-5 xl:grid-cols-3">
        {verifications && (
          <Panel
            className="xl:col-span-2"
            title="Credential verifications"
            tooltip="Submitted, in review and needs-more-info credentials, with a 24-hour SLA. Median time covers approvals over the last 90 days."
            to={link("verifications:read", "/admin/verifications")}
            linkLabel="Open verification queue"
            failed={verifications.error}
            failMessage="Could not load verification metrics."
            onRetry={retry}
          >
            {() => (
              <div className="space-y-5">
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Stat
                    label="Verification queue depth"
                    value={num(verifications.queueDepth)}
                    note={`${num(verifications.employeeQueued)} professionals, ${num(verifications.employerQueued)} facilities`}
                  />
                  <Stat
                    label="Median time to verify (90d)"
                    value={
                      has(verifications.medianTimeToVerifyHours)
                        ? `${verifications.medianTimeToVerifyHours} hrs`
                        : NO_DATA
                    }
                    note={`${num(verifications.approvedLast90Days)} approved in 90 days`}
                  />
                  <Stat
                    label={`SLA breaches (> ${verifications.slaHours}h)`}
                    value={num(verifications.slaBreaches)}
                    alert={verifications.slaBreaches > 0}
                  />
                </dl>
                <QueueBar data={verifications} />
                <p className="text-xs text-slate-500">
                  {num(verifications.expiringSoonCount)} expiring within{" "}
                  {verifications.expiringSoonDays} days,{" "}
                  {num(verifications.expiredCount)} expired
                </p>
              </div>
            )}
          </Panel>
        )}

        {users && (
          <Panel
            title="Users and organizations"
            to={link("users:read", "/admin/users")}
            linkLabel="Open user directory"
            failed={users.error}
            failMessage="Could not load user directory summary."
            onRetry={retry}
          >
            {() => (
              <Rows
                items={[
                  ["Professionals", num(users.totalEmployees)],
                  ["Healthcare employers", num(users.totalEmployers)],
                  [
                    "Suspended accounts",
                    num(users.suspendedAccounts),
                    "Blocked from login and matching",
                  ],
                  [
                    "Active support previews",
                    num(users.activeSupportPreviews),
                    "Read-only sessions",
                  ],
                ]}
              />
            )}
          </Panel>
        )}

        {marketplace && (
          <Panel
            className="xl:col-span-2"
            title="Marketplace performance"
            tooltip="Fill rate: jobs with at least one accepted application / total jobs. Shortlist rate: shortlisted or accepted / total applications. Suspended employers and professionals are excluded."
            failed={marketplace.error}
            failMessage="Could not load marketplace metrics."
            onRetry={retry}
          >
            {() => (
              <>
                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  <Rate
                    label="Fill rate (all-time)"
                    metric={marketplace.fillRateAllTime}
                    unit="jobs"
                  />
                  <Rate
                    label="Fill rate (last 30 days)"
                    metric={marketplace.fillRateLast30Days}
                    unit="jobs"
                  />
                  <Rate
                    label="Shortlist rate (all-time)"
                    metric={marketplace.shortlistRateAllTime}
                    unit="applications"
                  />
                  <Rate
                    label="Shortlist rate (last 30 days)"
                    metric={marketplace.shortlistRateLast30Days}
                    unit="applications"
                  />
                </div>
                <p className="mt-4 text-xs text-slate-500">
                  Active jobs: {num(marketplace.activeJobs)}
                </p>
              </>
            )}
          </Panel>
        )}

        {taxonomy && (
          <Panel
            title="Clinical taxonomy"
            to={link("taxonomy:manage", "/admin/taxonomy")}
            linkLabel="Manage taxonomy"
            failed={taxonomy.error}
            failMessage="Could not load taxonomy counts."
            onRetry={retry}
          >
            {() => (
              <Rows
                items={[
                  ["Total terms", num(taxonomy.totalTerms)],
                  ["Active", num(taxonomy.activeTerms)],
                  ["Deprecated", num(taxonomy.deprecatedTerms)],
                  ["Merged", num(taxonomy.mergedTerms)],
                ]}
              />
            )}
          </Panel>
        )}

        {ai && (
          <Panel
            className="xl:col-span-3"
            title="AI matching quality (simulated)"
            tooltip="Active published rule configuration and rates from the latest simulation replay. These are not live match results."
            to={link("ai:read", "/admin/ai")}
            linkLabel="Open AI governance"
            failed={ai.error}
            failMessage="Could not load AI governance metrics."
            onRetry={retry}
          >
            {() => {
              const sim = ai.latestSimulation;
              const config = ai.publishedConfig;
              return (
                <div className="grid gap-8 lg:grid-cols-2">
                  <Rows
                    items={[
                      [
                        "Published config",
                        config
                          ? `v${config.versionNumber}, ${config.modelKey}`
                          : NO_DATA,
                        config?.name,
                      ],
                      [
                        "Mean simulated score",
                        has(sim?.avgScoreAfter)
                          ? `${sim.avgScoreAfter} / 100`
                          : NO_DATA,
                      ],
                      [
                        "Last simulation",
                        sim ? formatDateTime(sim.simulatedAt) : NO_DATA,
                        sim &&
                          `Config v${sim.configVersion}, ${num(sim.sampleSize)} pairs`,
                      ],
                    ]}
                  />
                  <div className="space-y-5">
                    <Rate
                      label="Matches scoring 60% or higher"
                      metric={sim?.above60Rate}
                      unit="pairs"
                    />
                    <Rate
                      label="Strong matches, 80% or higher"
                      metric={sim?.above80Rate}
                      unit="pairs"
                    />
                  </div>
                </div>
              );
            }}
          </Panel>
        )}
      </div>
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
