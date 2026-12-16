import { useCallback, useEffect, useMemo, useState } from "react";
import {
  approveAiConfig,
  createAiDraft,
  debugAiMatch,
  getAiDebugOptions,
  getAiGovernanceConfigs,
  publishAiConfig,
  rollbackAiConfig,
  simulateAiConfig,
  updateAiDraft,
} from "@/services/adminService.js";
import { getErrorMessage } from "@/services/apiClient.js";

const DEFAULT_BASE_KEYS = [
  "location",
  "salary",
  "work_type",
  "work_mode",
  "institution_type",
  "languages",
  "health_priorities",
  "culture",
];

const DEFAULT_BONUS_KEY = "free_text_bonus";

export function useAiEngineConfig() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [notice, setNotice] = useState("");

  const [publishedConfig, setPublishedConfig] = useState(null);
  const [configs, setConfigs] = useState([]);
  const [simulations, setSimulations] = useState([]);
  const [weightDefinitions, setWeightDefinitions] = useState({});
  const [baseWeightKeys, setBaseWeightKeys] = useState(DEFAULT_BASE_KEYS);
  const [bonusWeightKey, setBonusWeightKey] = useState(DEFAULT_BONUS_KEY);
  const [allowedModels, setAllowedModels] = useState([]);
  const [protectedAttributes, setProtectedAttributes] = useState([]);
  const [secondApproverRequired, setSecondApproverRequired] = useState(false);

  const [selectedConfigId, setSelectedConfigId] = useState("");
  const [draftName, setDraftName] = useState("");
  const [draftModelKey, setDraftModelKey] = useState("weighted_rule_v1");
  const [draftWeights, setDraftWeights] = useState({});

  const [debugOptions, setDebugOptions] = useState({ jobs: [], candidates: [] });
  const [debugLoadingOptions, setDebugLoadingOptions] = useState(false);
  const [debugResult, setDebugResult] = useState(null);
  const [debugError, setDebugError] = useState("");
  const [debugRunning, setDebugRunning] = useState(false);

  const syncFormFromConfig = useCallback((cfg) => {
    if (!cfg) return;
    setDraftName(cfg.name || "");
    setDraftModelKey(cfg.model_key || "weighted_rule_v1");
    setDraftWeights({ ...(cfg.weights || {}) });
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAiGovernanceConfigs();
      const nextConfigs = Array.isArray(data?.configs) ? data.configs : [];
      const nextPublished = data?.publishedConfig || null;

      setPublishedConfig(nextPublished);
      setConfigs(nextConfigs);
      setSimulations(Array.isArray(data?.simulations) ? data.simulations : []);
      setWeightDefinitions(data?.weightDefinitions || {});
      setBaseWeightKeys(
        Array.isArray(data?.baseWeightKeys) ? data.baseWeightKeys : DEFAULT_BASE_KEYS,
      );
      setBonusWeightKey(data?.bonusWeightKey || DEFAULT_BONUS_KEY);
      setAllowedModels(Array.isArray(data?.allowedModels) ? data.allowedModels : []);
      setProtectedAttributes(
        Array.isArray(data?.protectedAttributes) ? data.protectedAttributes : [],
      );
      setSecondApproverRequired(Boolean(data?.secondApproverRequired));

      const preferred =
        nextConfigs.find((c) => c.id === selectedConfigId) ||
        nextConfigs.find((c) => c.status === "simulated" || c.status === "draft") ||
        nextConfigs.find((c) => c.status === "published") ||
        nextPublished;

      if (preferred) {
        if (preferred.id) setSelectedConfigId(preferred.id);
        syncFormFromConfig(preferred);
      }
    } catch (err) {
      setError(getErrorMessage(err) || "Failed to load AI governance configurations.");
    } finally {
      setLoading(false);
    }
  }, [selectedConfigId, syncFormFromConfig]);

  const loadDebuggerOptions = useCallback(async () => {
    setDebugLoadingOptions(true);
    try {
      const data = await getAiDebugOptions();
      setDebugOptions({
        jobs: Array.isArray(data?.jobs) ? data.jobs : [],
        candidates: Array.isArray(data?.candidates) ? data.candidates : [],
      });
    } catch {
      // Debugger shows explicit error if inspect fails
    } finally {
      setDebugLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    loadDebuggerOptions();
  }, [loadAll, loadDebuggerOptions]);

  const selectedConfig = useMemo(
    () => configs.find((c) => c.id === selectedConfigId) || null,
    [configs, selectedConfigId],
  );

  const selectConfig = useCallback(
    (configId) => {
      setSelectedConfigId(configId);
      const found = configs.find((c) => c.id === configId);
      if (found) syncFormFromConfig(found);
      setNotice("");
    },
    [configs, syncFormFromConfig],
  );

  const updateWeight = useCallback((key, rawVal) => {
    const num = Number(rawVal);
    if (!Number.isFinite(num)) return;
    setDraftWeights((prev) => ({
      ...prev,
      [key]: Math.round(num),
    }));
  }, []);

  const baseTotal = useMemo(
    () =>
      baseWeightKeys.reduce(
        (sum, key) => sum + Number(draftWeights?.[key] ?? 0),
        0,
      ),
    [baseWeightKeys, draftWeights],
  );

  const pointsRemaining = 100 - baseTotal;
  const isBaseTotalValid = baseTotal === 100;

  const hasUnsavedChanges = useMemo(() => {
    if (!selectedConfig) return true;
    if (draftName.trim() !== String(selectedConfig.name || "").trim()) return true;
    if (draftModelKey !== selectedConfig.model_key) return true;
    return JSON.stringify(draftWeights) !== JSON.stringify(selectedConfig.weights || {});
  }, [selectedConfig, draftName, draftModelKey, draftWeights]);

  const saveNewDraft = useCallback(
    async ({ name, reason }) => {
      setBusyAction("create");
      setNotice("");
      try {
        const created = await createAiDraft({
          name: (name || draftName || "Draft Scoring Config").trim(),
          modelKey: draftModelKey,
          weights: draftWeights,
          reason,
        });
        setSelectedConfigId(created.id);
        setNotice(`Created draft v${created.version_number} (${created.name}).`);
        await loadAll();
        return created;
      } finally {
        setBusyAction("");
      }
    },
    [draftName, draftModelKey, draftWeights, loadAll],
  );

  const saveDraftEdits = useCallback(
    async (reason) => {
      if (!selectedConfig) return null;
      setBusyAction("save");
      setNotice("");
      try {
        const updated = await updateAiDraft(selectedConfig.id, {
          name: draftName.trim(),
          modelKey: draftModelKey,
          weights: draftWeights,
          reason,
        });
        setNotice(
          `Saved changes to v${updated.version_number}. Status reset to draft — run Simulation before publishing.`,
        );
        await loadAll();
        return updated;
      } finally {
        setBusyAction("");
      }
    },
    [selectedConfig, draftName, draftModelKey, draftWeights, loadAll],
  );

  const runSimulation = useCallback(
    async (configId) => {
      const targetId = configId || selectedConfig?.id;
      if (!targetId) return null;
      setBusyAction("simulate");
      setNotice("");
      try {
        const res = await simulateAiConfig(targetId);
        setNotice(
          `Simulation completed across ${res?.simulationRun?.sample_size ?? 0} pairs.`,
        );
        await loadAll();
        return res;
      } finally {
        setBusyAction("");
      }
    },
    [selectedConfig, loadAll],
  );

  const approveSelected = useCallback(
    async (configId, reason = "") => {
      const targetId = configId || selectedConfig?.id;
      if (!targetId) return null;
      setBusyAction("approve");
      setNotice("");
      try {
        const updated = await approveAiConfig(targetId, reason ? { reason } : {});
        setNotice(`Recorded second-approver sign-off on v${updated.version_number}.`);
        await loadAll();
        return updated;
      } finally {
        setBusyAction("");
      }
    },
    [selectedConfig, loadAll],
  );

  const publishSelected = useCallback(
    async (configId, reason) => {
      const targetId = configId || selectedConfig?.id;
      if (!targetId) return null;
      setBusyAction("publish");
      setNotice("");
      try {
        const published = await publishAiConfig(targetId, { reason });
        setSelectedConfigId(published.id);
        setNotice(`Published v${published.version_number} to live matching.`);
        await loadAll();
        return published;
      } finally {
        setBusyAction("");
      }
    },
    [selectedConfig, loadAll],
  );

  const rollbackVersion = useCallback(
    async (sourceConfigId, reason) => {
      setBusyAction("rollback");
      setNotice("");
      try {
        const published = await rollbackAiConfig(sourceConfigId, { reason });
        setSelectedConfigId(published.id);
        setNotice(
          `Rolled back cleanly — published new active v${published.version_number}.`,
        );
        await loadAll();
        return published;
      } finally {
        setBusyAction("");
      }
    },
    [loadAll],
  );

  const inspectPair = useCallback(
    async ({ employeeUserId, jobId, useDraftPreview = false }) => {
      setDebugRunning(true);
      setDebugError("");
      try {
        const payload = { employeeUserId, jobId };
        if (useDraftPreview) {
          payload.modelKey = draftModelKey;
          payload.weights = draftWeights;
        } else if (publishedConfig?.id) {
          payload.configId = publishedConfig.id;
        }
        const data = await debugAiMatch(payload);
        setDebugResult(data);
        return data;
      } catch (err) {
        setDebugError(getErrorMessage(err) || "Failed to evaluate match pair.");
        return null;
      } finally {
        setDebugRunning(false);
      }
    },
    [draftModelKey, draftWeights, publishedConfig],
  );

  return {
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
  };
}

export default useAiEngineConfig;
