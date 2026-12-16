import { useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Bug,
  CheckCircle2,
  Cpu,
  History,
  RefreshCw,
  Rocket,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import EmptyState from "@/components/shared/EmptyState.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton.jsx";
import AiWeightsPanel from "@/features/admin/components/AiWeightsPanel.jsx";
import DiffViewer from "@/features/admin/components/shared/DiffViewer.jsx";
import ReasonRequiredModal from "@/features/admin/components/shared/ReasonRequiredModal.jsx";
import { useAdminPermissions } from "@/features/admin/hooks/useAdminPermissions.js";
import { useAiEngineConfig } from "@/features/admin/hooks/useAiEngineConfig.js";
import { getErrorMessage } from "@/services/apiClient.js";

const WORKSPACE_TABS = [
  { id: "weights", label: "Weights & Simulation", icon: SlidersHorizontal },
  { id: "debugger", label: "Match Debugger", icon: Bug },
  { id: "history", label: "Version History", icon: History },
];

const STATUS_BADGE_STYLES = {
  published:
    "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  simulated: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
  draft: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
  archived: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20",
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05, delayChildren: 0.03 },
  },
};

const sectionVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
  },
};

function toDiffSnapshot(cfg) {
  if (!cfg) return null;
  return {
    version_number: cfg.version_number,
    name: cfg.name,
    model_key: cfg.model_key,
    ...(cfg.weights || {}),
  };
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AiGovernancePage() {
  const { hasPermission } = useAdminPermissions();
  const canSimulate = hasPermission("ai:simulate");
  const canPublish = hasPermission("ai:publish");

  const {
    loading,
    error,
    busyAction,
    notice,
    setNotice,
    publishedConfig,
    configs,
    simulations,
    weightDefinitions,
    baseWeightKeys,
    bonusWeightKey,
    allowedModels,
    protectedAttributes,
    secondApproverRequired,
    selectedConfig,
    selectedConfigId,
    selectConfig,
    draftName,
    setDraftName,
    draftModelKey,
    setDraftModelKey,
    draftWeights,
    updateWeight,
    syncFormFromConfig,
    baseTotal,
    pointsRemaining,
    isBaseTotalValid,
    hasUnsavedChanges,
    loadAll,
    saveNewDraft,
    saveDraftEdits,
    runSimulation,
    approveSelected,
    publishSelected,
    rollbackVersion,
    debugOptions,
    debugLoadingOptions,
    debugResult,
    debugError,
    debugRunning,
    inspectPair,
  } = useAiEngineConfig();

  const [activeTab, setActiveTab] = useState("weights");
  const [reasonModal, setReasonModal] = useState(null); // null | { kind: "create" | "save" | "publish" | "rollback", targetConfig? }
  const [modalError, setModalError] = useState("");
  const [actionError, setActionError] = useState("");

  const [debugCandidateId, setDebugCandidateId] = useState("");
  const [debugJobId, setDebugJobId] = useState("");
  const [debugUseDraft, setDebugUseDraft] = useState(false);

  const latestSimForSelected = useMemo(() => {
    if (!selectedConfig) return null;
    return (
      simulations.find(
        (s) =>
          String(s.config_id) === String(selectedConfig.id) &&
          s.config_hash === selectedConfig.config_hash,
      ) || null
    );
  }, [simulations, selectedConfig]);

  const activeSimMetrics =
    latestSimForSelected?.metrics ||
    selectedConfig?.last_simulation_summary ||
    null;
  const activeSimPreview = latestSimForSelected?.results_preview || [];

  const publishedSnapshot = useMemo(
    () => toDiffSnapshot(publishedConfig),
    [publishedConfig],
  );

  const modalDiffAfter = useMemo(() => {
    if (!reasonModal) return null;
    if (reasonModal.kind === "publish") {
      return toDiffSnapshot(reasonModal.targetConfig || selectedConfig);
    }
    if (reasonModal.kind === "rollback") {
      return toDiffSnapshot(reasonModal.targetConfig);
    }
    return null;
  }, [reasonModal, selectedConfig]);

  async function handleModalConfirm(reason) {
    if (!reasonModal) return;
    setModalError("");
    setActionError("");
    try {
      if (reasonModal.kind === "create") {
        await saveNewDraft({ name: draftName, reason });
      } else if (reasonModal.kind === "save") {
        await saveDraftEdits(reason);
      } else if (reasonModal.kind === "publish") {
        await publishSelected(
          (reasonModal.targetConfig || selectedConfig)?.id,
          reason,
        );
      } else if (reasonModal.kind === "rollback") {
        await rollbackVersion(reasonModal.targetConfig?.id, reason);
      }
      setReasonModal(null);
    } catch (err) {
      setModalError(getErrorMessage(err) || "Action failed.");
    }
  }

  async function handleRunSimulation() {
    setActionError("");
    try {
      await runSimulation(selectedConfig?.id);
    } catch (err) {
      setActionError(getErrorMessage(err) || "Simulation failed.");
    }
  }

  async function handleApprove() {
    setActionError("");
    try {
      await approveSelected(selectedConfig?.id);
    } catch (err) {
      setActionError(getErrorMessage(err) || "Could not record approval.");
    }
  }

  async function handleInspectMatch(e) {
    e.preventDefault();
    await inspectPair({
      employeeUserId: debugCandidateId,
      jobId: debugJobId,
      useDraftPreview: debugUseDraft,
    });
  }

  const canDirectPublish =
    canPublish &&
    selectedConfig?.status === "simulated" &&
    selectedConfig?.simulation_hash === selectedConfig?.config_hash &&
    (!secondApproverRequired || Boolean(selectedConfig?.approved_by_admin_id));

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Header */}
        <motion.header
          variants={sectionVariants}
          className="flex flex-wrap items-start justify-between gap-4"
        >
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#DDF5F0] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
              <Cpu className="h-3.5 w-3.5 text-[#0dbeaf]" aria-hidden="true" />
              AI Governance
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#142D4E]">
              Matching Weights, Simulation & Debugger
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              Configure scoring weights with bounded guardrails, replay impact
              on real snapshots before publishing, and roll back any version
              safely.
            </p>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => loadAll()}
            disabled={loading}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0dbeaf] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#14d3c3] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </motion.button>
        </motion.header>

        {/* Notice & Error Banners */}
        <AnimatePresence initial={false}>
          {notice && (
            <motion.div
              key="ai-notice"
              role="status"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#0dbeaf]/30 bg-[#DDF5F0] px-4 py-3 text-xs font-bold text-[#0F766E]"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                {notice}
              </span>
              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss notice"
                className="rounded p-1 transition hover:bg-white/60"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {error && <ErrorBanner message={error} onRetry={loadAll} />}
        {actionError && (
          <ErrorBanner
            message={actionError}
            onRetry={() => setActionError("")}
          />
        )}

        {loading && configs.length === 0 ? (
          <LoadingSkeleton count={4} />
        ) : (
          <>
            {/* Live Config Summary & Version Picker */}
            <motion.div
              variants={sectionVariants}
              className="grid gap-4 lg:grid-cols-3"
            >
              <div className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F766E]">
                      Active Published Configuration
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-[#142D4E]">
                      v{publishedConfig?.version_number ?? 1} ·{" "}
                      {publishedConfig?.name || "Baseline Rule Scorer v1"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Rule mode:{" "}
                      <code className="rounded bg-[#F5F8FC] px-1.5 py-0.5 font-mono text-[11px] text-[#0F766E]">
                        {publishedConfig?.model_key || "weighted_rule_v1"}
                      </code>{" "}
                      · Hash:{" "}
                      <code className="font-mono text-[11px] text-slate-600">
                        {String(publishedConfig?.config_hash || "").slice(
                          0,
                          12,
                        )}
                      </code>
                      {publishedConfig?.source === "fallback" &&
                        " (fallback default)"}
                    </p>
                  </div>

                  {secondApproverRequired && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Two-person publish approval ON
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs">
                <label
                  htmlFor="ai-version-picker"
                  className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500"
                >
                  Editing / Inspecting Version
                </label>
                <select
                  id="ai-version-picker"
                  value={selectedConfigId}
                  onChange={(e) => selectConfig(e.target.value)}
                  className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#142D4E] focus:border-[#0dbeaf] focus:outline-none focus:ring-2 focus:ring-[#0dbeaf]/20"
                >
                  {configs.map((cfg) => (
                    <option key={cfg.id} value={cfg.id}>
                      v{cfg.version_number} ({cfg.status}) — {cfg.name}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Lifecycle:{" "}
                  <strong className="text-[#0F766E]">
                    draft → simulated → published
                  </strong>
                </p>
              </div>
            </motion.div>

            {/* Sliding Navigation Tabs */}
            <motion.div variants={sectionVariants}>
              <div
                role="tablist"
                aria-label="AI governance sections"
                className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
              >
                {WORKSPACE_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                        active
                          ? "text-white"
                          : "text-slate-600 hover:text-[#142D4E]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="activeAiGovTab"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className="absolute inset-0 rounded-lg bg-[#0dbeaf] shadow-sm"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className="relative z-10 h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </motion.div>

            {/* Animated Tab Panels */}
            <AnimatePresence mode="wait" initial={false}>
              {activeTab === "weights" && (
                <motion.div
                  key="tab-weights"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-6"
                >
                  {/* Weights Editor */}
                  <AiWeightsPanel
                    selectedConfig={selectedConfig}
                    draftName={draftName}
                    onChangeName={setDraftName}
                    draftModelKey={draftModelKey}
                    onChangeModelKey={setDraftModelKey}
                    draftWeights={draftWeights}
                    onChangeWeight={updateWeight}
                    weightDefinitions={weightDefinitions}
                    baseWeightKeys={baseWeightKeys}
                    bonusWeightKey={bonusWeightKey}
                    allowedModels={allowedModels}
                    protectedAttributes={protectedAttributes}
                    baseTotal={baseTotal}
                    pointsRemaining={pointsRemaining}
                    isBaseTotalValid={isBaseTotalValid}
                    hasUnsavedChanges={hasUnsavedChanges}
                    canSimulate={canSimulate}
                    busyAction={busyAction}
                    onSaveDraft={() => {
                      setModalError("");
                      setReasonModal({
                        kind: "save",
                        targetConfig: selectedConfig,
                      });
                    }}
                    onCreateDraft={() => {
                      setModalError("");
                      setReasonModal({ kind: "create" });
                    }}
                    onSimulate={handleRunSimulation}
                    onResetForm={() => syncFormFromConfig(selectedConfig)}
                  />

                  {/* Simulation Impact & Publish Controls */}
                  <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7EFF7] pb-4">
                      <div>
                        <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#142D4E]">
                          <Activity
                            className="h-5 w-5 text-[#0dbeaf]"
                            aria-hidden="true"
                          />
                          Simulation Impact & Publish Gate
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          Read-only replay against a deterministic snapshot (max
                          200 pairs) comparing this version against the
                          currently published baseline.
                        </p>
                      </div>

                      {selectedConfig &&
                        selectedConfig.status !== "published" &&
                        selectedConfig.status !== "archived" && (
                          <div className="flex flex-wrap items-center gap-2">
                            {secondApproverRequired &&
                              canPublish &&
                              selectedConfig.status === "simulated" &&
                              !selectedConfig.approved_by_admin_id && (
                                <button
                                  type="button"
                                  disabled={Boolean(busyAction)}
                                  onClick={handleApprove}
                                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#0dbeaf] bg-white px-4 text-xs font-bold text-[#0F766E] transition hover:bg-[#DDF5F0]/60 disabled:opacity-50"
                                >
                                  <ShieldCheck
                                    className="h-4 w-4 text-[#0dbeaf]"
                                    aria-hidden="true"
                                  />
                                  {busyAction === "approve"
                                    ? "Approving..."
                                    : "Record 2nd approval"}
                                </button>
                              )}

                            {canPublish && (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                disabled={
                                  !canDirectPublish || Boolean(busyAction)
                                }
                                onClick={() => {
                                  setModalError("");
                                  setReasonModal({
                                    kind: "publish",
                                    targetConfig: selectedConfig,
                                  });
                                }}
                                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0dbeaf] px-4 text-xs font-bold text-white transition hover:bg-[#14d3c3] disabled:cursor-not-allowed disabled:opacity-45"
                              >
                                <Rocket
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                                Publish v{selectedConfig.version_number}
                              </motion.button>
                            )}
                          </div>
                        )}
                    </div>

                    {selectedConfig?.status === "draft" && (
                      <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                        <AlertCircle
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          This configuration is a <strong>draft</strong>. Run{" "}
                          <strong>Simulate impact</strong> before publishing.
                        </span>
                      </div>
                    )}

                    {secondApproverRequired &&
                      selectedConfig?.approved_by_email && (
                        <div className="mt-3 rounded-xl border border-[#0dbeaf]/30 bg-[#DDF5F0]/40 px-3.5 py-2 text-xs text-[#0F766E]">
                          Second approval recorded by{" "}
                          <strong>{selectedConfig.approved_by_email}</strong> at{" "}
                          {formatDateTime(selectedConfig.approved_at)}.
                        </div>
                      )}

                    {!activeSimMetrics ? (
                      <div className="mt-4">
                        <EmptyState
                          title="No simulation recorded for this version yet"
                          description="Save your draft weights and click Simulate impact to inspect score distribution changes and rank movers."
                        />
                      </div>
                    ) : (
                      <div className="mt-5 space-y-5">
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3.5">
                            <p className="text-[11px] font-bold uppercase text-slate-500">
                              Snapshot Evaluated
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-[#142D4E]">
                              {activeSimMetrics.samplePairs} pairs
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {activeSimMetrics.sampleJobs} jobs ×{" "}
                              {activeSimMetrics.sampleCandidates} clinicians
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3.5">
                            <p className="text-[11px] font-bold uppercase text-slate-500">
                              Average Score Change
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-[#142D4E]">
                              {activeSimMetrics.avgScoreBefore} →{" "}
                              {activeSimMetrics.avgScoreAfter}
                            </p>
                            <p className="text-[11px] font-semibold text-[#0F766E]">
                              Delta:{" "}
                              {activeSimMetrics.avgScoreDelta >= 0 ? "+" : ""}
                              {activeSimMetrics.avgScoreDelta} pts
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3.5">
                            <p className="text-[11px] font-bold uppercase text-slate-500">
                              Threshold Shifts (60% / 80%)
                            </p>
                            <p className="mt-1 text-sm font-extrabold text-[#142D4E]">
                              ≥60%:{" "}
                              {activeSimMetrics.thresholds?.above60Before ?? 0}{" "}
                              → {activeSimMetrics.thresholds?.above60After ?? 0}
                            </p>
                            <p className="text-xs font-bold text-[#142D4E]">
                              ≥80%:{" "}
                              {activeSimMetrics.thresholds?.above80Before ?? 0}{" "}
                              → {activeSimMetrics.thresholds?.above80After ?? 0}
                            </p>
                          </div>

                          <div className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-3.5">
                            <p className="text-[11px] font-bold uppercase text-slate-500">
                              Rank Changes & Gates
                            </p>
                            <p className="mt-1 text-lg font-extrabold text-[#142D4E]">
                              {activeSimMetrics.rankChangedCount} rank shifts
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Strict-gated to 0:{" "}
                              {activeSimMetrics.gatedOutCount ?? 0}
                            </p>
                          </div>
                        </div>

                        {activeSimPreview.length > 0 && (
                          <div className="overflow-x-auto rounded-xl border border-[#E7EFF7]">
                            <table className="min-w-full divide-y divide-[#E7EFF7] text-left text-xs">
                              <thead className="bg-[#F5F8FC] text-[11px] font-extrabold uppercase text-slate-500">
                                <tr>
                                  <th className="px-3.5 py-2.5">
                                    Anonymized Candidate
                                  </th>
                                  <th className="px-3.5 py-2.5">Job Title</th>
                                  <th className="px-3.5 py-2.5">Score</th>
                                  <th className="px-3.5 py-2.5">Rank Change</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#E7EFF7] bg-white">
                                {activeSimPreview.map((row, i) => (
                                  <tr
                                    key={`${row.jobId}-${row.candidateId}-${i}`}
                                    className="transition hover:bg-[#F8FAFD]"
                                  >
                                    <td className="px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#142D4E]">
                                      {row.candidateLabel || row.candidateId}
                                    </td>
                                    <td className="px-3.5 py-2.5 font-medium text-slate-700">
                                      {row.jobTitle}
                                    </td>
                                    <td className="px-3.5 py-2.5">
                                      <span className="text-slate-500">
                                        {row.beforeScore}
                                      </span>{" "}
                                      →{" "}
                                      <strong className="text-[#0F766E]">
                                        {row.afterScore}
                                      </strong>
                                    </td>
                                    <td className="px-3.5 py-2.5 font-bold">
                                      {row.rankDelta > 0 ? (
                                        <span className="inline-flex items-center gap-0.5 text-emerald-700">
                                          <ArrowUpRight className="h-3.5 w-3.5" />
                                          +{row.rankDelta} (#{row.beforeRank} →
                                          #{row.afterRank})
                                        </span>
                                      ) : row.rankDelta < 0 ? (
                                        <span className="inline-flex items-center gap-0.5 text-red-700">
                                          <ArrowDownRight className="h-3.5 w-3.5" />
                                          {row.rankDelta} (#{row.beforeRank} → #
                                          {row.afterRank})
                                        </span>
                                      ) : (
                                        <span className="text-slate-400">
                                          Unchanged (#{row.afterRank})
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                </motion.div>
              )}

              {activeTab === "debugger" && (
                <motion.section
                  key="tab-debugger"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
                >
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#142D4E]">
                    <Bug
                      className="h-5 w-5 text-[#0dbeaf]"
                      aria-hidden="true"
                    />
                    Match Debugger (Anonymized Factor Breakdown)
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Select a clinician ID and active job to inspect per-factor
                    points without exposing names, emails, licenses, or TINs.
                  </p>

                  <form
                    onSubmit={handleInspectMatch}
                    className="mt-4 grid gap-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="sm:col-span-5">
                      <label
                        htmlFor="debugger-candidate"
                        className="block text-xs font-bold text-[#142D4E]"
                      >
                        Clinician (anonymized)
                      </label>
                      <select
                        id="debugger-candidate"
                        value={debugCandidateId}
                        onChange={(e) => setDebugCandidateId(e.target.value)}
                        disabled={debugLoadingOptions}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#142D4E] focus:border-[#0dbeaf] focus:outline-none focus:ring-2 focus:ring-[#0dbeaf]/20"
                      >
                        <option value="">Select clinician...</option>
                        {debugOptions.candidates.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-4">
                      <label
                        htmlFor="debugger-job"
                        className="block text-xs font-bold text-[#142D4E]"
                      >
                        Active job
                      </label>
                      <select
                        id="debugger-job"
                        value={debugJobId}
                        onChange={(e) => setDebugJobId(e.target.value)}
                        disabled={debugLoadingOptions}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-[#142D4E] focus:border-[#0dbeaf] focus:outline-none focus:ring-2 focus:ring-[#0dbeaf]/20"
                      >
                        <option value="">Select job...</option>
                        {debugOptions.jobs.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-2 sm:col-span-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#142D4E]">
                        <input
                          type="checkbox"
                          checked={debugUseDraft}
                          onChange={(e) => setDebugUseDraft(e.target.checked)}
                          className="h-4 w-4 accent-[#0dbeaf]"
                        />
                        Use editor draft weights
                      </label>
                      <motion.button
                        type="submit"
                        whileTap={{ scale: 0.97 }}
                        disabled={
                          !debugCandidateId || !debugJobId || debugRunning
                        }
                        className="inline-flex h-10 items-center justify-center rounded-xl bg-[#0dbeaf] px-4 text-xs font-bold text-white transition hover:bg-[#14d3c3] disabled:opacity-45"
                      >
                        {debugRunning ? "Inspecting..." : "Inspect score"}
                      </motion.button>
                    </div>
                  </form>

                  {debugError && (
                    <div className="mt-3">
                      <ErrorBanner message={debugError} />
                    </div>
                  )}

                  {debugResult && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-5 space-y-4 rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/60 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-[#142D4E]">
                          <p className="font-extrabold">
                            {debugResult.candidate?.label} ×{" "}
                            {debugResult.job?.title}
                          </p>
                          <p className="text-slate-500">
                            Mode:{" "}
                            <code className="font-mono text-[#0F766E]">
                              {debugResult.configUsed?.modelKey}
                            </code>{" "}
                            · Candidate loc:{" "}
                            {debugResult.candidate?.location || "—"} vs Job loc:{" "}
                            {debugResult.job?.location || "—"}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="inline-flex items-center rounded-xl bg-[#DDF5F0] px-3 py-1.5 text-base font-extrabold text-[#0F766E]">
                            Score: {debugResult.score} / 100
                          </span>
                          {debugResult.gatedOut && (
                            <p className="mt-1 text-[11px] font-bold text-red-700">
                              {debugResult.gateReason}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-3">
                        {(debugResult.factors || []).map((f) => {
                          const pct =
                            f.maxWeight > 0
                              ? Math.min(
                                  100,
                                  Math.round((f.earned / f.maxWeight) * 100),
                                )
                              : 0;
                          return (
                            <div
                              key={f.key}
                              className="rounded-lg border border-[#E7EFF7] bg-white p-3 text-xs"
                            >
                              <div className="flex items-center justify-between font-bold text-[#142D4E]">
                                <span>{f.label}</span>
                                <span className="text-[#0F766E]">
                                  {f.earned} / {f.maxWeight}
                                </span>
                              </div>
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${pct}%` }}
                                  transition={{
                                    duration: 0.4,
                                    ease: "easeOut",
                                  }}
                                  className="h-full rounded-full bg-[#0dbeaf]"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </motion.section>
              )}

              {activeTab === "history" && (
                <motion.section
                  key="tab-history"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-xs sm:p-6"
                >
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#142D4E]">
                    <History
                      className="h-5 w-5 text-[#0dbeaf]"
                      aria-hidden="true"
                    />
                    Version History & One-Click Rollback
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Append-only version history. Rolling back creates a new
                    monotonic published version copied from a prior snapshot.
                  </p>

                  {configs.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="No AI configuration versions found"
                        description="Run migration 012_phase5_ai_governance.sql to seed Baseline v1."
                      />
                    </div>
                  ) : (
                    <div className="mt-4 overflow-x-auto rounded-xl border border-[#E7EFF7]">
                      <table className="min-w-full divide-y divide-[#E7EFF7] text-left text-xs">
                        <thead className="bg-[#F5F8FC] text-[11px] font-extrabold uppercase text-slate-500">
                          <tr>
                            <th className="px-3.5 py-2.5">Version</th>
                            <th className="px-3.5 py-2.5">Status</th>
                            <th className="px-3.5 py-2.5">Rule Mode</th>
                            <th className="px-3.5 py-2.5">Reason</th>
                            <th className="px-3.5 py-2.5">Updated</th>
                            <th className="px-3.5 py-2.5 text-right">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E7EFF7] bg-white">
                          {configs.map((cfg) => (
                            <tr
                              key={cfg.id}
                              className="transition hover:bg-[#F8FAFD]"
                            >
                              <td className="px-3.5 py-3">
                                <div className="font-extrabold text-[#142D4E]">
                                  v{cfg.version_number} · {cfg.name}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400">
                                  {String(cfg.config_hash || "").slice(0, 12)}
                                </div>
                              </td>
                              <td className="px-3.5 py-3">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                                    STATUS_BADGE_STYLES[cfg.status] ||
                                    STATUS_BADGE_STYLES.archived
                                  }`}
                                >
                                  {cfg.status}
                                </span>
                              </td>
                              <td className="px-3.5 py-3 font-mono text-[11px] text-[#0F766E]">
                                {cfg.model_key}
                              </td>
                              <td className="max-w-xs truncate px-3.5 py-3 text-slate-600">
                                {cfg.reason}
                              </td>
                              <td className="px-3.5 py-3 text-slate-500">
                                {formatDateTime(
                                  cfg.published_at || cfg.updated_at,
                                )}
                              </td>
                              <td className="px-3.5 py-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      selectConfig(cfg.id);
                                      setActiveTab("weights");
                                    }}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#142D4E] transition hover:border-[#0dbeaf] hover:text-[#0F766E]"
                                  >
                                    Inspect
                                  </button>
                                  {canPublish && cfg.status !== "published" && (
                                    <button
                                      type="button"
                                      disabled={Boolean(busyAction)}
                                      onClick={() => {
                                        setModalError("");
                                        setReasonModal({
                                          kind: "rollback",
                                          targetConfig: cfg,
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[#0dbeaf] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#14d3c3] disabled:opacity-45"
                                    >
                                      <RotateCcw
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Rollback
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </motion.section>
              )}
            </AnimatePresence>
          </>
        )}

        {/* Reason & Diff Confirmation Modal */}
        <ReasonRequiredModal
          open={Boolean(reasonModal)}
          title={
            reasonModal?.kind === "create"
              ? "Save as New Draft Version"
              : reasonModal?.kind === "save"
                ? `Save Edits to v${reasonModal?.targetConfig?.version_number ?? ""}`
                : reasonModal?.kind === "publish"
                  ? `Publish v${(reasonModal?.targetConfig || selectedConfig)?.version_number ?? ""}`
                  : `Rollback to v${reasonModal?.targetConfig?.version_number ?? ""}`
          }
          description={
            reasonModal?.kind === "publish"
              ? "Publishing switches live matching immediately to this simulated snapshot."
              : reasonModal?.kind === "rollback"
                ? "Rolling back creates a new published version copied from this historical configuration."
                : "Record an audit reason describing why these AI configuration changes are being saved."
          }
          confirmLabel={
            reasonModal?.kind === "publish"
              ? "Confirm Publish"
              : reasonModal?.kind === "rollback"
                ? "Confirm Rollback"
                : "Save Changes"
          }
          minLength={5}
          loading={Boolean(busyAction)}
          serverError={modalError}
          onConfirm={handleModalConfirm}
          onClose={() => !busyAction && setReasonModal(null)}
        >
          {modalDiffAfter && publishedSnapshot && (
            <div className="mt-2">
              <DiffViewer before={publishedSnapshot} after={modalDiffAfter} />
            </div>
          )}
        </ReasonRequiredModal>
      </motion.div>
    </MotionConfig>
  );
}
