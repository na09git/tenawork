import { AlertTriangle, CheckCircle2, Cpu, Lock, Play, Plus, RotateCcw, Save, ShieldCheck } from "lucide-react";

const STATUS_BADGE_MAP = {
  published: "bg-[#DDF5F0] text-[#0F766E] border-[#18A999]/30",
  simulated: "bg-sky-50 text-sky-800 border-sky-200",
  draft: "bg-amber-50 text-amber-800 border-amber-200",
  archived: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function AiWeightsPanel({
  selectedConfig,
  draftName,
  onChangeName,
  draftModelKey,
  onChangeModelKey,
  draftWeights,
  onChangeWeight,
  weightDefinitions = {},
  baseWeightKeys = [],
  bonusWeightKey = "free_text_bonus",
  allowedModels = [],
  protectedAttributes = [],
  baseTotal = 100,
  pointsRemaining = 0,
  isBaseTotalValid = true,
  hasUnsavedChanges = false,
  canSimulate = false,
  busyAction = "",
  onSaveDraft,
  onCreateDraft,
  onSimulate,
  onResetForm,
}) {
  const isReadOnlyConfig =
    selectedConfig?.status === "published" || selectedConfig?.status === "archived";
  const bonusDef = weightDefinitions[bonusWeightKey] || {
    label: "Bio & description bonus",
    min: 0,
    max: 15,
    description: "Optional extra points (0–15); final score stays capped at 100.",
  };

  const statusClass =
    STATUS_BADGE_MAP[selectedConfig?.status] || STATUS_BADGE_MAP.draft;

  return (
    <section className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7EFF7] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-[#142D4E]">
              Scoring Weights &amp; Model Config
            </h2>
            {selectedConfig && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold capitalize ${statusClass}`}
              >
                v{selectedConfig.version_number} · {selectedConfig.status}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            The 8 base factors must sum to <strong className="text-[#142D4E]">100</strong>.{" "}
            <code className="rounded bg-[#F5F8FC] px-1 py-0.5 text-[11px]">free_text_bonus</code>{" "}
            is an optional bonus (0–15) and final match scores remain capped at 100.
          </p>
        </div>

        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold ${
            isBaseTotalValid
              ? "border-[#18A999]/40 bg-[#DDF5F0]/70 text-[#0F766E]"
              : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
          role="status"
          aria-live="polite"
        >
          {isBaseTotalValid ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div>
            <div>Base total: {baseTotal} / 100</div>
            <div className="text-[11px] font-semibold">
              {pointsRemaining === 0
                ? "0 points remaining"
                : pointsRemaining > 0
                  ? `${pointsRemaining} points remaining to allocate`
                  : `${Math.abs(pointsRemaining)} points over 100`}
            </div>
          </div>
        </div>
      </div>

      {isReadOnlyConfig && (
        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-[#F5F8FC] px-3.5 py-2.5 text-xs text-slate-700">
          <Lock className="h-4 w-4 shrink-0 text-[#142D4E]" aria-hidden="true" />
          <span>
            Viewing locked <strong>{selectedConfig.status}</strong> snapshot v
            {selectedConfig.version_number}. Adjust sliders below and click{" "}
            <strong>Save as new draft</strong> to branch into an editable version.
          </span>
        </div>
      )}

      {/* Config Name & Model Rule Selector */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="ai-config-name"
            className="block text-xs font-bold text-[#142D4E]"
          >
            Configuration name
          </label>
          <input
            id="ai-config-name"
            type="text"
            value={draftName}
            disabled={!canSimulate}
            maxLength={150}
            onChange={(e) => onChangeName?.(e.target.value)}
            placeholder="e.g. Q2 Addis Retention Boost"
            className="mt-1.5 h-10 w-full rounded-xl border border-[#E7EFF7] bg-white px-3 text-sm text-[#142D4E] focus:border-[#18A999] focus:outline-none focus:ring-2 focus:ring-[#18A999]/20 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label
            htmlFor="ai-model-select"
            className="block text-xs font-bold text-[#142D4E]"
          >
            Scoring rule mode
          </label>
          <div className="relative mt-1.5">
            <Cpu
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <select
              id="ai-model-select"
              value={draftModelKey}
              disabled={!canSimulate}
              onChange={(e) => onChangeModelKey?.(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#E7EFF7] bg-white pl-9 pr-3 text-sm font-medium text-[#142D4E] focus:border-[#18A999] focus:outline-none focus:ring-2 focus:ring-[#18A999]/20 disabled:bg-slate-50"
            >
              {allowedModels.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label} ({m.key})
                </option>
              ))}
            </select>
          </div>
          {allowedModels.find((m) => m.key === draftModelKey)?.description && (
            <p className="mt-1 text-[11px] text-slate-500">
              {allowedModels.find((m) => m.key === draftModelKey).description}
            </p>
          )}
        </div>
      </div>

      {/* 8 Base Factor Sliders */}
      <div className="mt-6">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Base Scoring Factors (Must Total 100)
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {baseWeightKeys.map((key) => {
            const def = weightDefinitions[key] || {
              label: key,
              min: 0,
              max: 45,
              description: "",
            };
            const val = Number(draftWeights?.[key] ?? 0);
            return (
              <div
                key={key}
                className="rounded-xl border border-[#E7EFF7] bg-[#F5F8FC]/55 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`weight-${key}`}
                    className="text-xs font-bold text-[#142D4E]"
                  >
                    {def.label}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      aria-label={`${def.label} value`}
                      min={def.min}
                      max={def.max}
                      step={1}
                      disabled={!canSimulate}
                      value={val}
                      onChange={(e) => onChangeWeight?.(key, e.target.value)}
                      className="h-7 w-14 rounded-lg border border-[#E7EFF7] bg-white px-2 text-right text-xs font-bold text-[#142D4E] focus:border-[#18A999] focus:outline-none disabled:bg-slate-50"
                    />
                    <span className="text-[11px] font-semibold text-slate-500">
                      pts
                    </span>
                  </div>
                </div>

                <input
                  id={`weight-${key}`}
                  type="range"
                  min={def.min}
                  max={def.max}
                  step={1}
                  disabled={!canSimulate}
                  value={val}
                  onChange={(e) => onChangeWeight?.(key, e.target.value)}
                  className="mt-2.5 h-2 w-full cursor-pointer accent-[#18A999] disabled:cursor-not-allowed"
                />

                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Bounds: {def.min}–{def.max}</span>
                  <span>{def.description}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Optional Free-Text Bonus */}
      <div className="mt-5 rounded-xl border border-[#E7EFF7] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label
              htmlFor={`weight-${bonusWeightKey}`}
              className="text-xs font-extrabold text-[#142D4E]"
            >
              {bonusDef.label} (Separate Bonus)
            </label>
            <p className="text-[11px] text-slate-500">{bonusDef.description}</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              aria-label={`${bonusDef.label} value`}
              min={bonusDef.min}
              max={bonusDef.max}
              step={1}
              disabled={!canSimulate}
              value={Number(draftWeights?.[bonusWeightKey] ?? 0)}
              onChange={(e) => onChangeWeight?.(bonusWeightKey, e.target.value)}
              className="h-8 w-16 rounded-lg border border-[#E7EFF7] bg-white px-2 text-right text-xs font-bold text-[#142D4E] focus:border-[#18A999] focus:outline-none disabled:bg-slate-50"
            />
            <span className="text-xs font-semibold text-slate-500">
              / {bonusDef.max} max bonus
            </span>
          </div>
        </div>
        <input
          id={`weight-${bonusWeightKey}`}
          type="range"
          min={bonusDef.min}
          max={bonusDef.max}
          step={1}
          disabled={!canSimulate}
          value={Number(draftWeights?.[bonusWeightKey] ?? 0)}
          onChange={(e) => onChangeWeight?.(bonusWeightKey, e.target.value)}
          className="mt-2.5 h-2 w-full cursor-pointer accent-[#142D4E] disabled:cursor-not-allowed"
        />
      </div>

      {/* Protected Attribute Guardrail */}
      <div className="mt-5 rounded-xl border border-[#18A999]/30 bg-[#DDF5F0]/40 p-3.5">
        <div className="flex items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
            aria-hidden="true"
          />
          <div className="text-xs text-[#142D4E]">
            <p className="font-bold">Protected-Attribute Guardrail Active (Server + Schema)</p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Non-scoring / protected fields cannot be added as factors:{" "}
              <span className="font-mono">
                {protectedAttributes.slice(0, 10).join(", ")}
                {protectedAttributes.length > 10 ? "…" : ""}
              </span>
              . Unknown or protected keys are rejected with HTTP 400 / 422.
            </p>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      {canSimulate && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7EFF7] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {!isReadOnlyConfig && (
              <button
                type="button"
                disabled={!isBaseTotalValid || !hasUnsavedChanges || Boolean(busyAction)}
                onClick={onSaveDraft}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#142D4E] bg-[#142D4E] px-4 text-xs font-bold text-white transition hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === "save" ? "Saving..." : "Save draft changes"}
              </button>
            )}

            <button
              type="button"
              disabled={!isBaseTotalValid || Boolean(busyAction)}
              onClick={onCreateDraft}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-white px-4 text-xs font-bold text-[#142D4E] transition hover:border-[#18A999] hover:text-[#0F766E] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Save as new draft
            </button>

            {hasUnsavedChanges && (
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={onResetForm}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-[#F5F8FC] hover:text-[#142D4E]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Discard unsaved
              </button>
            )}
          </div>

          {!isReadOnlyConfig && selectedConfig && (
            <button
              type="button"
              disabled={!isBaseTotalValid || hasUnsavedChanges || Boolean(busyAction)}
              onClick={onSimulate}
              title={
                hasUnsavedChanges
                  ? "Save draft changes before simulating"
                  : "Replay this draft on a bounded real match snapshot"
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#18A999] px-4 text-xs font-bold text-white transition hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {busyAction === "simulate" ? "Simulating..." : "Simulate impact"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
