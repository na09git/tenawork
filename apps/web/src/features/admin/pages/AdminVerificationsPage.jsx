import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  X,
  XCircle,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import { getErrorMessage } from "@/services/apiClient.js";
import {
  getAdminVerifications,
  resolveVerificationAssetUrl,
  reviewVerification,
} from "@/services/verificationService.js";

const STATUS_TABS = [
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
];

const ROLE_FILTERS = [
  { value: "ALL", label: "All" },
  { value: "EMPLOYEE", label: "Professionals" },
  { value: "EMPLOYER", label: "Employers" },
];

function isImageUrl(url = "") {
  return /\.(jpg|jpeg|png|webp)(\?.*)?$/i.test(url);
}

export default function AdminVerificationsPage() {
  const [statusFilter, setStatusFilter] = useState("pending");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [pendingKey, setPendingKey] = useState(null);

  const [previewDoc, setPreviewDoc] = useState(null); // { title, url }
  const [rejectTarget, setRejectTarget] = useState(null); // submission item
  const [rejectNotes, setRejectNotes] = useState("");
  const [rejectError, setRejectError] = useState("");

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminVerifications({
        status: statusFilter,
        role: roleFilter,
      });
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        getErrorMessage(err) || "Could not load verification queue.",
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, roleFilter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    if (!previewDoc && !rejectTarget) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setPreviewDoc(null);
        setRejectTarget(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [previewDoc, rejectTarget]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [
        item.name,
        item.fullName,
        item.email,
        item.licenseNumber,
        item.facilityLicenseNumber,
        item.tinNumber,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [items, searchQuery]);

  async function handleApprove(item) {
    const key = `${item.role}-${item.profileId}`;
    if (pendingKey) return;
    setPendingKey(key);
    setActionError(null);

    try {
      await reviewVerification(item.role, item.profileId, {
        action: "approve",
      });
      await loadQueue();
    } catch (err) {
      setActionError(
        getErrorMessage(err) || "Could not approve verification.",
      );
    } finally {
      setPendingKey(null);
    }
  }

  async function handleRejectSubmit(e) {
    e.preventDefault();
    if (!rejectTarget || pendingKey) return;
    const trimmed = rejectNotes.trim();
    if (!trimmed) {
      setRejectError("Please provide a rejection reason for the applicant.");
      return;
    }

    const key = `${rejectTarget.role}-${rejectTarget.profileId}`;
    setPendingKey(key);
    setRejectError("");
    setActionError(null);

    try {
      await reviewVerification(rejectTarget.role, rejectTarget.profileId, {
        action: "reject",
        notes: trimmed,
      });
      setRejectTarget(null);
      setRejectNotes("");
      await loadQueue();
    } catch (err) {
      setRejectError(
        getErrorMessage(err) || "Could not reject verification.",
      );
    } finally {
      setPendingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DDF5F0] text-[#0F766E]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#142D4E] sm:text-2xl">
              Credential Verification Queue
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Inspect practicing licenses and healthcare facility documents before granting Verified status.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadQueue}
          disabled={loading}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#E7EFF7] bg-white px-4 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E] disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </header>

      {/* Filters */}
      <section
        aria-label="Queue filters"
        className="flex flex-col gap-3 rounded-2xl border border-[#E7EFF7] bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Status filter"
            className="inline-flex rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-1"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.value)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#142D4E] text-white"
                      : "text-slate-600 hover:text-[#142D4E]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Role filter"
            className="inline-flex rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-1"
          >
            {ROLE_FILTERS.map((rf) => {
              const active = roleFilter === rf.value;
              return (
                <button
                  key={rf.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRoleFilter(rf.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#18A999] text-white"
                      : "text-slate-600 hover:text-[#142D4E]"
                  }`}
                >
                  {rf.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, email, license..."
            aria-label="Search submissions"
            className="h-10 w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 pl-9 pr-3 text-xs font-medium text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
          />
        </div>
      </section>

      {actionError && <ErrorBanner message={actionError} />}

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={loadQueue} />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          title={`No ${statusFilter} submissions`}
          message="Submissions matching these filters will appear here."
        />
      ) : (
        <div className="space-y-4">
          {visibleItems.map((item) => {
            const isEmployer = item.role === "EMPLOYER";
            const licenseUrl = resolveVerificationAssetUrl(
              item.licenseDocumentUrl,
            );
            const degreeUrl = resolveVerificationAssetUrl(
              item.degreeDocumentUrl,
            );
            const isWorking =
              pendingKey === `${item.role}-${item.profileId}`;

            return (
              <article
                key={`${item.role}-${item.profileId}`}
                className="flex flex-col gap-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F0F7] px-2 py-0.5 text-[11px] font-extrabold text-[#142D4E]">
                      {isEmployer ? (
                        <Building2 className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Stethoscope className="h-3 w-3" aria-hidden="true" />
                      )}
                      {isEmployer ? "Employer" : "Professional"}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        item.verificationStatus === "verified"
                          ? "bg-[#DDF5F0] text-[#0F6E64]"
                          : item.verificationStatus === "rejected"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.verificationStatus}
                    </span>
                    {item.submittedAt && (
                      <span className="text-xs text-slate-400">
                        Submitted{" "}
                        {new Date(item.submittedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-base font-extrabold text-[#142D4E]">
                      {item.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {item.email}
                      {item.isEmailVerified
                        ? " · Email verified"
                        : " · Email unverified"}
                    </p>
                  </div>

                  <dl className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#243247]">
                    {isEmployer ? (
                      <>
                        <div>
                          <dt className="inline text-slate-400">
                            Facility License:{" "}
                          </dt>
                          <dd className="inline font-bold">
                            {item.facilityLicenseNumber || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-slate-400">TIN: </dt>
                          <dd className="inline font-bold">
                            {item.tinNumber || "—"}
                          </dd>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <dt className="inline text-slate-400">License #: </dt>
                          <dd className="inline font-bold">
                            {item.licenseNumber || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline text-slate-400">Expiry: </dt>
                          <dd className="inline font-bold">
                            {item.licenseExpiryDate
                              ? String(item.licenseExpiryDate).slice(0, 10)
                              : "—"}
                          </dd>
                        </div>
                      </>
                    )}
                  </dl>

                  {item.verificationNotes && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                      Rejection note: {item.verificationNotes}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {licenseUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDoc({
                            title: `${item.name} — License Document`,
                            url: licenseUrl,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3 py-1.5 text-xs font-bold text-[#142D4E] hover:border-[#18A999]"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Inspect License
                      </button>
                    )}
                    {degreeUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDoc({
                            title: `${item.name} — Degree Certificate`,
                            url: degreeUrl,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-[#F5F8FC] px-3 py-1.5 text-xs font-bold text-[#142D4E] hover:border-[#18A999]"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        Inspect Degree
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {item.verificationStatus !== "verified" && (
                    <button
                      type="button"
                      disabled={Boolean(pendingKey)}
                      onClick={() => handleApprove(item)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#18A999] px-4 text-xs font-bold text-white transition hover:bg-[#0F8F82] disabled:opacity-60"
                    >
                      {isWorking ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Approve
                    </button>
                  )}

                  {item.verificationStatus !== "rejected" && (
                    <button
                      type="button"
                      disabled={Boolean(pendingKey)}
                      onClick={() => {
                        setRejectTarget(item);
                        setRejectNotes("");
                        setRejectError("");
                      }}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-xs font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Document Inspector Modal */}
      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewDoc.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D4E]/50 p-4 backdrop-blur-xs"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E7EFF7] px-5 py-3.5">
              <h2 className="truncate text-sm font-extrabold text-[#142D4E]">
                {previewDoc.title}
              </h2>
              <div className="flex items-center gap-3">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
                >
                  Open in new tab
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="Close document preview"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#F5F8FC] p-4">
              {isImageUrl(previewDoc.url) ? (
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  className="mx-auto max-h-[75vh] rounded-xl border border-[#E7EFF7] object-contain shadow-sm"
                />
              ) : (
                <iframe
                  title={previewDoc.title}
                  src={previewDoc.url}
                  className="h-[72vh] w-full rounded-xl border border-[#E7EFF7] bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reject verification"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D4E]/50 p-4 backdrop-blur-xs"
          onClick={() => setRejectTarget(null)}
        >
          <form
            onSubmit={handleRejectSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#142D4E]">
                Reject {rejectTarget.name}
              </h2>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Close reject dialog"
                className="rounded-lg p-1 text-slate-400 hover:text-[#142D4E]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {rejectError && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
              >
                {rejectError}
              </p>
            )}

            <div>
              <label
                htmlFor="admin-reject-notes"
                className="mb-1.5 block text-xs font-bold text-[#142D4E]"
              >
                Reason for rejection (visible to the user) *
              </label>
              <textarea
                id="admin-reject-notes"
                rows={4}
                maxLength={1000}
                value={rejectNotes}
                onChange={(e) => setRejectNotes(e.target.value)}
                placeholder="e.g. License document is expired or text is illegible. Please upload a clear photo or PDF."
                className="w-full rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3 text-sm text-[#142D4E] focus:border-[#18A999] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#18A999]/15"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-[#E7EFF7] px-4 py-2 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(pendingKey)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {pendingKey && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
