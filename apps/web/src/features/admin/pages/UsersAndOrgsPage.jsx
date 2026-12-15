import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  CreditCard,
  Eye,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import SupportPreviewPanel from "@/features/admin/components/SupportPreviewPanel.jsx";
import UserDirectoryTable from "@/features/admin/components/UserDirectoryTable.jsx";
import ReasonRequiredModal from "@/features/admin/components/shared/ReasonRequiredModal.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import {
  endSupportPreview,
  getAdminUserDetail,
  getAdminUsers,
  reactivateAdminUser,
  startSupportPreview,
  suspendAdminUser,
} from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

const DEFAULT_FILTERS = {
  role: "ALL",
  status: "all",
  verificationStatus: "all",
  subscriptionStatus: "all",
  q: "",
};

export default function UsersAndOrgsPage() {
  const { hasPermission } = useAdminPermissions();
  const canSuspend = hasPermission("users:suspend");
  const canStartPreview = hasPermission("impersonation:start");

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedUserId, setSelectedUserId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [modalMode, setModalMode] = useState(null); // null | "suspend" | "reactivate" | "preview"
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  const [previewSession, setPreviewSession] = useState(null);
  const [notice, setNotice] = useState("");

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        role: filters.role,
        status: filters.status,
        page,
        limit: 20,
      };
      if (filters.verificationStatus && filters.verificationStatus !== "all") {
        params.verificationStatus = filters.verificationStatus;
      }
      if (filters.subscriptionStatus && filters.subscriptionStatus !== "all") {
        params.subscriptionStatus = filters.subscriptionStatus;
      }
      if (filters.q.trim()) {
        params.q = filters.q.trim();
      }
      const res = await getAdminUsers(params);
      setUsers(res.users);
      setPagination(res.pagination);
    } catch (err) {
      setError(getErrorMessage(err) || "Failed to load user directory.");
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const loadAccountDetail = useCallback(async (userId) => {
    if (!userId) return;
    setDetailLoading(true);
    setDetailError("");
    try {
      const data = await getAdminUserDetail(userId);
      setDetail(data);
    } catch (err) {
      setDetailError(getErrorMessage(err) || "Failed to load account details.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedUserId) {
      loadAccountDetail(selectedUserId);
    } else {
      setDetail(null);
    }
  }, [selectedUserId, loadAccountDetail]);

  function handleFilterChange(name, value) {
    setPage(1);
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function handleResetFilters() {
    setPage(1);
    setFilters(DEFAULT_FILTERS);
  }

  async function handleModalConfirm(reason) {
    if (!detail || !modalMode) return;
    setModalLoading(true);
    setModalError("");
    setNotice("");

    try {
      if (modalMode === "suspend") {
        await suspendAdminUser(detail.id, reason);
        setNotice(`Account ${detail.email} suspended.`);
        await Promise.all([loadDirectory(), loadAccountDetail(detail.id)]);
      } else if (modalMode === "reactivate") {
        await reactivateAdminUser(detail.id, reason);
        setNotice(`Account ${detail.email} reactivated.`);
        await Promise.all([loadDirectory(), loadAccountDetail(detail.id)]);
      } else if (modalMode === "preview") {
        const session = await startSupportPreview(detail.id, reason);
        setPreviewSession(session);
        setSelectedUserId(null);
        setNotice(
          `Support Preview started for ${session.targetName} (auto-expires in 15 minutes).`,
        );
      }
      setModalMode(null);
    } catch (err) {
      setModalError(getErrorMessage(err) || "Action failed.");
    } finally {
      setModalLoading(false);
    }
  }

  const handleExitPreview = useCallback(
    async ({ expired = false } = {}) => {
      const activeId = previewSession?.sessionId;
      setPreviewSession(null);
      if (!activeId) return;
      try {
        await endSupportPreview(activeId, {
          expired,
          reason: expired
            ? "Support preview expired automatically"
            : "Exited support preview",
        });
      } catch {
        // Session may already be expired server-side
      }
      if (expired) {
        setNotice("Support Preview session expired and closed automatically.");
      }
    },
    [previewSession?.sessionId],
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0F766E]">
            <Users className="h-4 w-4" aria-hidden="true" />
            Directory &amp; Account Governance
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E]">
            Users &amp; Healthcare Organizations
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect clinician and facility accounts, manage suspensions, and launch audited read-only Support Previews.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDirectory}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-white px-3.5 py-2 text-xs font-bold text-[#142D4E] transition hover:bg-[#F5F8FC] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Refresh
        </button>
      </header>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#18A999]/30 bg-[#DDF5F0] px-4 py-3 text-xs font-bold text-[#0F766E]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Dismiss notice"
            className="rounded p-1 hover:bg-white/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {previewSession && (
        <SupportPreviewPanel
          session={previewSession}
          onExit={() => handleExitPreview({ expired: false })}
          onExpired={() => handleExitPreview({ expired: true })}
        />
      )}

      <UserDirectoryTable
        users={users}
        filters={filters}
        pagination={pagination}
        loading={loading}
        error={error}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
        onPageChange={(nextPage) => setPage(nextPage)}
        onRetry={loadDirectory}
        onSelectUser={(userId) => setSelectedUserId(userId)}
      />

      {/* Account Detail Drawer */}
      {selectedUserId && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            onClick={() => setSelectedUserId(null)}
            aria-hidden="true"
            className="fixed inset-0 bg-[#142D4E]/45 backdrop-blur-[2px]"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Account details"
            className="relative z-10 flex h-full w-full max-w-xl flex-col bg-[#F5F8FC] shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#E7EFF7] bg-white px-5 py-4">
              <h2 className="text-base font-extrabold text-[#142D4E]">
                Account Details
              </h2>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                aria-label="Close account details"
                className="rounded-lg border border-[#E7EFF7] p-1.5 text-slate-600 hover:bg-[#F5F8FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {detailLoading ? (
                <LoadingSkeleton count={2} />
              ) : detailError ? (
                <ErrorBanner
                  message={detailError}
                  onRetry={() => loadAccountDetail(selectedUserId)}
                />
              ) : detail ? (
                <>
                  <section className="rounded-xl border border-[#E7EFF7] bg-white p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-base font-extrabold text-[#142D4E]">
                          {detail.displayName}
                        </p>
                        <p className="text-slate-500">{detail.email}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          detail.isSuspended
                            ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                            : "bg-[#DDF5F0] text-[#0F766E]"
                        }`}
                      >
                        {detail.isSuspended ? "Suspended" : "Active"}
                      </span>
                    </div>

                    <p className="text-slate-600">
                      Role: <strong className="text-[#142D4E]">{detail.role}</strong> · Email{" "}
                      {detail.isEmailVerified ? "verified" : "unverified"}
                    </p>

                    {detail.isSuspended && (
                      <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-900">
                        <p className="font-bold">Suspension reason (admin only):</p>
                        <p className="mt-0.5">{detail.suspendedReason || "No reason stored"}</p>
                        {detail.suspendedByAdminEmail && (
                          <p className="mt-1 text-[11px] text-red-700">
                            By {detail.suspendedByAdminEmail}
                          </p>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Read-only Billing */}
                  <section className="rounded-xl border border-[#E7EFF7] bg-white p-4">
                    <h3 className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-slate-500">
                      <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                      Billing &amp; Subscription (Read-Only)
                    </h3>
                    <p className="mt-2 font-bold text-[#142D4E]">
                      Free / No active billing plan (not configured)
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Tier: {detail.subscription?.tier || "free"} · Status:{" "}
                      {detail.subscription?.status || "none"}
                    </p>
                  </section>

                  {/* Profile & Verification Summary */}
                  <section className="rounded-xl border border-[#E7EFF7] bg-white p-4 space-y-2">
                    <h3 className="flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-slate-500">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Profile &amp; Verification
                    </h3>
                    <p>
                      Verification:{" "}
                      <strong className="text-[#142D4E]">
                        {detail.profile?.verificationStatus || "unverified"}
                      </strong>
                    </p>
                    <p>
                      Location:{" "}
                      <strong className="text-[#142D4E]">
                        {detail.profile?.location || "Not set"}
                      </strong>
                    </p>
                    <p className="text-slate-600">
                      Conversations: {detail.metrics?.conversationsCount ?? 0} ·{" "}
                      {detail.role === "EMPLOYER"
                        ? `Jobs: ${detail.metrics?.jobsCount ?? 0} (${detail.metrics?.activeJobsCount ?? 0} active)`
                        : `Applications: ${detail.metrics?.applicationsCount ?? 0} · Saved: ${detail.metrics?.savedJobsCount ?? 0}`}
                    </p>
                  </section>

                  {/* Governance Actions */}
                  <section className="rounded-xl border border-[#E7EFF7] bg-white p-4 space-y-2.5">
                    <h3 className="font-extrabold uppercase tracking-wider text-slate-500">
                      Admin Actions
                    </h3>

                    <div className="flex flex-wrap gap-2">
                      {canStartPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalError("");
                            setModalMode("preview");
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#142D4E] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0F766E]"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Support Preview
                        </button>
                      )}

                      {canSuspend && (
                        <button
                          type="button"
                          onClick={() => {
                            setModalError("");
                            setModalMode(detail.isSuspended ? "reactivate" : "suspend");
                          }}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white transition ${
                            detail.isSuspended
                              ? "bg-[#0F766E] hover:bg-[#142D4E]"
                              : "bg-red-600 hover:bg-red-700"
                          }`}
                        >
                          {detail.isSuspended ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Reactivate
                            </>
                          ) : (
                            <>
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                              Suspend
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </section>

                  {/* Recent Account Audit Events */}
                  {Array.isArray(detail.recentAuditEvents) &&
                    detail.recentAuditEvents.length > 0 && (
                      <section className="rounded-xl border border-[#E7EFF7] bg-white p-4 space-y-2">
                        <h3 className="font-extrabold uppercase tracking-wider text-slate-500">
                          Recent Account Audit Events
                        </h3>
                        <ul className="divide-y divide-[#E7EFF7]">
                          {detail.recentAuditEvents.map((ev) => (
                            <li key={ev.id} className="py-2">
                              <p className="font-bold text-[#142D4E]">{ev.action}</p>
                              <p className="text-[11px] text-slate-500">
                                {ev.actor_email || "System"} ·{" "}
                                {new Date(ev.created_at).toLocaleString()}
                              </p>
                              {ev.reason && (
                                <p className="mt-0.5 text-[11px] text-slate-600">
                                  Reason: {ev.reason}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                </>
              ) : null}
            </div>
          </aside>
        </div>
      )}

      <ReasonRequiredModal
        open={Boolean(modalMode)}
        title={
          modalMode === "suspend"
            ? `Suspend ${detail?.email || "account"}`
            : modalMode === "reactivate"
              ? `Reactivate ${detail?.email || "account"}`
              : `Start Support Preview for ${detail?.displayName || "user"}`
        }
        description={
          modalMode === "preview"
            ? "Opens a 15-minute read-only Support Preview inside Users & Orgs. Every section viewed is written to the audit log."
            : "This status change is audited and immediately updates user access."
        }
        confirmLabel={
          modalMode === "suspend"
            ? "Suspend account"
            : modalMode === "reactivate"
              ? "Reactivate account"
              : "Start Support Preview"
        }
        confirmVariant={modalMode === "suspend" ? "danger" : "primary"}
        minLength={5}
        loading={modalLoading}
        serverError={modalError}
        onConfirm={handleModalConfirm}
        onClose={() => !modalLoading && setModalMode(null)}
      />
    </div>
  );
}
