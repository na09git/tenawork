import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  GitMerge,
  History,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Tags,
  X,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import DiffViewer from "@/features/admin/components/shared/DiffViewer.jsx";
import ReasonRequiredModal from "@/features/admin/components/shared/ReasonRequiredModal.jsx";
import {
  createTaxonomyTerm,
  deprecateTaxonomyTerm,
  getTaxonomyTerms,
  getTaxonomyTermUsage,
  getTaxonomyTermVersions,
  mergeTaxonomyTerms,
  reactivateTaxonomyTerm,
  updateTaxonomyTerm,
} from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

export const CATEGORY_TABS = [
  { value: "specialty", label: "Specialties" },
  { value: "license_type", label: "License Types" },
  { value: "language", label: "Languages" },
];

export const TAXONOMY_STATUS_STYLES = {
  active: "bg-[#DDF5F0] text-[#0F766E]",
  deprecated: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  merged: "bg-slate-100 text-slate-600",
};

export function formatUsageSummary(usage) {
  if (!usage) return "Used by 0 profiles · Jobs: N/A";
  const profilesText = `${usage.profileCount ?? 0} ${
    usage.profileCount === 1 ? "profile" : "profiles"
  }`;
  const jobsText =
    usage.jobCount === null || usage.jobCount === undefined
      ? "Jobs: N/A"
      : `${usage.jobCount} ${usage.jobCount === 1 ? "job" : "jobs"}`;
  return `Used by ${profilesText} · ${jobsText}`;
}

export default function TaxonomyPage() {
  const [category, setCategory] = useState("specialty");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [terms, setTerms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Create / Edit modal state
  const [formModal, setFormModal] = useState(null); // null | { mode: "create" | "edit", term? }
  const [formName, setFormName] = useState("");
  const [formSynonyms, setFormSynonyms] = useState("");
  const [formReason, setFormReason] = useState("");
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Deprecate / Reactivate modal state
  const [statusModal, setStatusModal] = useState(null); // null | { mode: "deprecate" | "reactivate", term, usage }
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState("");

  // Merge modal state
  const [mergeModal, setMergeModal] = useState(null); // null | { sourceTerm, targetTermId, usage }
  const [mergeReason, setMergeReason] = useState("");
  const [mergeSaving, setMergeSaving] = useState(false);
  const [mergeError, setMergeError] = useState("");

  // Version & Diff drawer state
  const [versionsDrawer, setVersionsDrawer] = useState(null); // null | { term, versions, loading, error }

  const loadTerms = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getTaxonomyTerms({
        category,
        status: statusFilter,
        q: searchQuery.trim() || undefined,
      });
      setTerms(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err) || "Failed to load taxonomy terms.");
    } finally {
      setLoading(false);
    }
  }, [category, statusFilter, searchQuery]);

  useEffect(() => {
    loadTerms();
  }, [loadTerms]);

  const mergeTargets = useMemo(() => {
    if (!mergeModal?.sourceTerm) return [];
    return terms.filter(
      (t) =>
        t.status === "active" &&
        t.category === mergeModal.sourceTerm.category &&
        String(t.id) !== String(mergeModal.sourceTerm.id),
    );
  }, [mergeModal, terms]);

  function openCreateModal() {
    setFormModal({ mode: "create" });
    setFormName("");
    setFormSynonyms("");
    setFormReason("");
    setFormError("");
  }

  function openEditModal(term) {
    setFormModal({ mode: "edit", term });
    setFormName(term.name || "");
    setFormSynonyms(Array.isArray(term.synonyms) ? term.synonyms.join(", ") : "");
    setFormReason("");
    setFormError("");
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    if (formSaving || !formModal) return;

    const trimmedName = formName.trim();
    const trimmedReason = formReason.trim();
    const synonymsList = formSynonyms
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!trimmedName) {
      setFormError("Term name is required.");
      return;
    }
    if (trimmedReason.length < 5) {
      setFormError("Please enter a reason of at least 5 characters.");
      return;
    }

    setFormSaving(true);
    setFormError("");
    try {
      if (formModal.mode === "create") {
        await createTaxonomyTerm({
          category,
          name: trimmedName,
          synonyms: synonymsList,
          reason: trimmedReason,
        });
        setNotice(`Created '${trimmedName}'.`);
      } else {
        const res = await updateTaxonomyTerm(formModal.term.id, {
          name: trimmedName,
          synonyms: synonymsList,
          reason: trimmedReason,
        });
        setNotice(`Updated '${res.name || trimmedName}'.`);
      }
      setFormModal(null);
      await loadTerms();
    } catch (err) {
      setFormError(getErrorMessage(err) || "Could not save taxonomy term.");
    } finally {
      setFormSaving(false);
    }
  }

  async function openStatusModal(mode, term) {
    setStatusError("");
    setStatusModal({ mode, term, usage: term.usage || null });
    try {
      const liveUsage = await getTaxonomyTermUsage(term.id);
      setStatusModal((prev) =>
        prev && prev.term.id === term.id ? { ...prev, usage: liveUsage } : prev,
      );
    } catch {
      // Keep cached term usage if refresh lookup fails
    }
  }

  async function handleStatusConfirm(reason) {
    if (!statusModal) return;
    setStatusSaving(true);
    setStatusError("");
    try {
      if (statusModal.mode === "deprecate") {
        await deprecateTaxonomyTerm(statusModal.term.id, reason);
        setNotice(
          `Deprecated '${statusModal.term.name}'. Existing profiles/jobs keep this value.`,
        );
      } else {
        await reactivateTaxonomyTerm(statusModal.term.id, reason);
        setNotice(`Reactivated '${statusModal.term.name}'.`);
      }
      setStatusModal(null);
      await loadTerms();
    } catch (err) {
      setStatusError(getErrorMessage(err) || "Failed to update term status.");
    } finally {
      setStatusSaving(false);
    }
  }

  async function openMergeModal(term) {
    const candidates = terms.filter(
      (t) =>
        t.status === "active" &&
        t.category === term.category &&
        String(t.id) !== String(term.id),
    );
    setMergeError("");
    setMergeReason("");
    setMergeModal({
      sourceTerm: term,
      targetTermId: candidates[0]?.id || "",
      usage: term.usage || null,
    });
    try {
      const liveUsage = await getTaxonomyTermUsage(term.id);
      setMergeModal((prev) =>
        prev && prev.sourceTerm.id === term.id
          ? { ...prev, usage: liveUsage }
          : prev,
      );
    } catch {
      // Keep cached usage
    }
  }

  async function handleMergeSubmit(e) {
    e.preventDefault();
    if (!mergeModal || mergeSaving) return;
    const trimmedReason = mergeReason.trim();
    if (!mergeModal.targetTermId) {
      setMergeError("Select an active target term to merge into.");
      return;
    }
    if (trimmedReason.length < 5) {
      setMergeError("Please enter a reason of at least 5 characters.");
      return;
    }

    setMergeSaving(true);
    setMergeError("");
    try {
      const result = await mergeTaxonomyTerms(mergeModal.sourceTerm.id, {
        targetTermId: mergeModal.targetTermId,
        reason: trimmedReason,
      });
      const rw = result?.rewrites || {};
      const jobsPart =
        rw.jobs === null || rw.jobs === undefined
          ? ""
          : `, ${rw.jobs} jobs`;
      setNotice(
        `Merged '${mergeModal.sourceTerm.name}' into '${result?.target?.name || "target"}' (${rw.profiles ?? 0} profiles${jobsPart} rewritten).`,
      );
      setMergeModal(null);
      await loadTerms();
    } catch (err) {
      setMergeError(getErrorMessage(err) || "Merge failed.");
    } finally {
      setMergeSaving(false);
    }
  }

  async function openVersionsDrawer(term) {
    setVersionsDrawer({ term, versions: [], loading: true, error: "" });
    try {
      const versions = await getTaxonomyTermVersions(term.id);
      setVersionsDrawer({
        term,
        versions: Array.isArray(versions) ? versions : [],
        loading: false,
        error: "",
      });
    } catch (err) {
      setVersionsDrawer({
        term,
        versions: [],
        loading: false,
        error: getErrorMessage(err) || "Failed to load version history.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#0F766E]">
            <Tags className="h-4 w-4" aria-hidden="true" />
            Super Admin Governance
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E]">
            Clinical Taxonomy
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage specialties, license types, and languages with synonyms, safe merges, deprecation, and versioned diffs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTerms}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EFF7] bg-white px-3.5 py-2 text-xs font-bold text-[#142D4E] hover:bg-[#F5F8FC] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#142D4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0F766E]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add term
          </button>
        </div>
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

      {/* Category tabs & filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Taxonomy categories" className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.value)}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-[#142D4E] text-white"
                    : "border border-[#E7EFF7] bg-white text-slate-600 hover:text-[#142D4E]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-[#E7EFF7] bg-white px-3 py-1.5">
            <Search className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search taxonomy terms"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or synonym..."
              className="w-44 bg-transparent text-xs text-[#142D4E] placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter taxonomy status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#E7EFF7] bg-white px-3 py-1.5 text-xs font-semibold text-[#142D4E]"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="deprecated">Deprecated</option>
            <option value="merged">Merged</option>
          </select>
        </div>
      </div>

      {/* Terms list */}
      {loading ? (
        <LoadingSkeleton count={3} />
      ) : error ? (
        <ErrorBanner message={error} onRetry={loadTerms} />
      ) : terms.length === 0 ? (
        <EmptyState
          title="No taxonomy terms found"
          message="Try adjusting the search or add a new term to this category."
        />
      ) : (
        <ul className="divide-y divide-[#E7EFF7] rounded-xl border border-[#E7EFF7] bg-white">
          {terms.map((term) => (
            <li key={term.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-extrabold text-[#142D4E]">
                      {term.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        TAXONOMY_STATUS_STYLES[term.status] ||
                        TAXONOMY_STATUS_STYLES.active
                      }`}
                    >
                      {term.status}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                      v{term.version}
                    </span>
                    {term.status === "merged" && term.merged_into_name && (
                      <span className="text-xs font-semibold text-slate-500">
                        → {term.merged_into_name}
                      </span>
                    )}
                  </div>

                  <p className="text-xs font-medium text-slate-600">
                    {formatUsageSummary(term.usage)}
                  </p>

                  {Array.isArray(term.synonyms) && term.synonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] font-semibold text-slate-400">
                        Synonyms:
                      </span>
                      {term.synonyms.map((syn) => (
                        <span
                          key={syn}
                          className="rounded-md border border-[#E7EFF7] bg-[#F5F8FC] px-2 py-0.5 text-[11px] font-medium text-[#142D4E]"
                        >
                          {syn}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openVersionsDrawer(term)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E7EFF7] px-2.5 py-1.5 text-xs font-semibold text-[#142D4E] hover:bg-[#F5F8FC]"
                  >
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    History
                  </button>

                  {term.status !== "merged" && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(term)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E7EFF7] px-2.5 py-1.5 text-xs font-semibold text-[#142D4E] hover:bg-[#F5F8FC]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>

                      {term.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => openStatusModal("deprecate", term)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          Deprecate
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openStatusModal("reactivate", term)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#18A999]/40 bg-[#DDF5F0]/70 px-2.5 py-1.5 text-xs font-bold text-[#0F766E] hover:bg-[#DDF5F0]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Reactivate
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openMergeModal(term)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#142D4E] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#0F766E]"
                      >
                        <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                        Merge
                      </button>
                    </>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Create / Edit Modal */}
      {formModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={formModal.mode === "create" ? "Add taxonomy term" : "Edit taxonomy term"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D4E]/45 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleFormSubmit}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#142D4E]">
                {formModal.mode === "create"
                  ? `Add ${category.replace("_", " ")}`
                  : `Edit '${formModal.term.name}'`}
              </h2>
              <button
                type="button"
                onClick={() => setFormModal(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-[#F5F8FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label htmlFor="tax-term-name" className="block text-xs font-bold text-[#142D4E]">
                Canonical Name <span className="text-red-600">*</span>
              </label>
              <input
                id="tax-term-name"
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                maxLength={150}
                required
                className="mt-1 w-full rounded-lg border border-[#E7EFF7] px-3 py-2 text-xs text-[#142D4E]"
              />
            </div>

            <div>
              <label htmlFor="tax-term-synonyms" className="block text-xs font-bold text-[#142D4E]">
                Synonyms (comma-separated)
              </label>
              <input
                id="tax-term-synonyms"
                type="text"
                value={formSynonyms}
                onChange={(e) => setFormSynonyms(e.target.value)}
                placeholder="e.g. RN, Registered Nurse"
                className="mt-1 w-full rounded-lg border border-[#E7EFF7] px-3 py-2 text-xs text-[#142D4E]"
              />
            </div>

            <div>
              <label htmlFor="tax-term-reason" className="block text-xs font-bold text-[#142D4E]">
                Change Reason (audit log) <span className="text-red-600">*</span>
              </label>
              <textarea
                id="tax-term-reason"
                rows={2}
                value={formReason}
                onChange={(e) => setFormReason(e.target.value)}
                placeholder="Explain why this term is being added or modified..."
                required
                className="mt-1 w-full rounded-lg border border-[#E7EFF7] px-3 py-2 text-xs text-[#142D4E]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormModal(null)}
                className="rounded-lg border border-[#E7EFF7] px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formSaving}
                className="rounded-lg bg-[#142D4E] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {formSaving ? "Saving..." : "Save term"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Deprecate / Reactivate Modal */}
      <ReasonRequiredModal
        open={Boolean(statusModal)}
        title={
          statusModal?.mode === "deprecate"
            ? `Deprecate '${statusModal?.term?.name}'`
            : `Reactivate '${statusModal?.term?.name}'`
        }
        description={
          statusModal?.mode === "deprecate"
            ? "Deprecating hides this term from new selections without removing it from existing profiles or jobs."
            : "Restores this term to active selection without modifying existing profile or job values."
        }
        confirmLabel={
          statusModal?.mode === "deprecate" ? "Deprecate term" : "Reactivate term"
        }
        minLength={5}
        loading={statusSaving}
        serverError={statusError}
        onConfirm={handleStatusConfirm}
        onClose={() => !statusSaving && setStatusModal(null)}
      >
        {statusModal && (
          <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC] p-3 text-xs text-[#142D4E]">
            <strong>Current usage impact:</strong>{" "}
            {formatUsageSummary(statusModal.usage)}
          </div>
        )}
      </ReasonRequiredModal>

      {/* Merge Modal */}
      {mergeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Merge '${mergeModal.sourceTerm.name}'`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D4E]/45 p-4 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleMergeSubmit}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#142D4E]">
                Merge &lsquo;{mergeModal.sourceTerm.name}&rsquo;
              </h2>
              <button
                type="button"
                onClick={() => setMergeModal(null)}
                aria-label="Close merge modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-[#F5F8FC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <p className="font-bold">
                Impact: {formatUsageSummary(mergeModal.usage)}
              </p>
              <p className="mt-1">
                Matching profiles and jobs will be rewritten to the target term, and &lsquo;{mergeModal.sourceTerm.name}&rsquo; will become a synonym on the target.
              </p>
            </div>

            <div>
              <label htmlFor="merge-target-select" className="block text-xs font-bold text-[#142D4E]">
                Target active term <span className="text-red-600">*</span>
              </label>
              <select
                id="merge-target-select"
                value={mergeModal.targetTermId}
                onChange={(e) =>
                  setMergeModal((prev) => ({ ...prev, targetTermId: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white px-3 py-2 text-xs text-[#142D4E]"
              >
                {mergeTargets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="merge-reason-input" className="block text-xs font-bold text-[#142D4E]">
                Merge Reason (audit log) <span className="text-red-600">*</span>
              </label>
              <textarea
                id="merge-reason-input"
                rows={2}
                value={mergeReason}
                onChange={(e) => setMergeReason(e.target.value)}
                placeholder="Explain why these terms are being consolidated..."
                required
                className="mt-1 w-full rounded-lg border border-[#E7EFF7] px-3 py-2 text-xs text-[#142D4E]"
              />
            </div>

            {mergeError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {mergeError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMergeModal(null)}
                className="rounded-lg border border-[#E7EFF7] px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={mergeSaving || mergeTargets.length === 0}
                className="rounded-lg bg-[#142D4E] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {mergeSaving ? "Merging..." : "Confirm merge"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Version History & Diff Drawer */}
      {versionsDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setVersionsDrawer(null)}
            aria-hidden="true"
            className="fixed inset-0 bg-[#142D4E]/45 backdrop-blur-[2px]"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Version history for ${versionsDrawer.term.name}`}
            className="relative z-10 flex h-full w-full max-w-xl flex-col bg-[#F5F8FC] shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-[#E7EFF7] bg-white px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-[#142D4E]">
                  Version History: {versionsDrawer.term.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Append-only change log &amp; before/after diffs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVersionsDrawer(null)}
                aria-label="Close history drawer"
                className="rounded-lg border border-[#E7EFF7] p-1.5 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              {versionsDrawer.loading ? (
                <LoadingSkeleton count={2} />
              ) : versionsDrawer.error ? (
                <ErrorBanner
                  message={versionsDrawer.error}
                  onRetry={() => openVersionsDrawer(versionsDrawer.term)}
                />
              ) : versionsDrawer.versions.length === 0 ? (
                <EmptyState
                  title="No version history"
                  message="Version snapshots appear here once changes are recorded."
                />
              ) : (
                versionsDrawer.versions.map((v) => (
                  <div
                    key={v.id}
                    className="space-y-3 rounded-xl border border-[#E7EFF7] bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#142D4E] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          v{v.version}
                        </span>
                        <span className="font-bold uppercase text-[#0F766E]">
                          {v.action}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(v.created_at).toLocaleString()}
                      </span>
                    </div>

                    <p className="text-slate-600">
                      <strong className="text-[#142D4E]">By:</strong>{" "}
                      {v.changed_by_email || "System"} ·{" "}
                      <strong className="text-[#142D4E]">Reason:</strong> {v.reason}
                    </p>

                    <DiffViewer before={v.before_value} after={v.after_value} />
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
