import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { HEALTH_PRIORITY_OPTIONS } from "../../constants/preferenceOptions";
import { useWizardStore } from "@/store/useWizardStore";

const MAX_BIO_LENGTH = 500;

const CONTROL_BASE =
  "w-full rounded-lg border bg-white px-3 text-sm text-[#142D4E] transition focus:outline-none focus:ring-4";
const CONTROL_VALID =
  "border-[#E7EFF7] hover:border-slate-300 focus:border-[#18A999] focus:ring-[#18A999]/15";
const CONTROL_ERROR =
  "border-red-500 focus:border-red-500 focus:ring-red-500/15";

export function validatePriorities(values) {
  const errors = {};
  if (
    !Array.isArray(values.healthPriorities) ||
    values.healthPriorities.length === 0
  ) {
    errors.healthPriorities = "Select at least one care priority.";
  }
  if (String(values.freeText ?? "").length > MAX_BIO_LENGTH) {
    errors.freeText = `Keep your bio under ${MAX_BIO_LENGTH} characters.`;
  }
  return errors;
}

export default function StepPriorities({
  onBack,
  onSaveAndExit,
  onSubmit,
  isSaving = false,
  saveError = null,
}) {
  const healthPriorities = useWizardStore((s) => s.values.healthPriorities);
  const freeText = useWizardStore((s) => s.values.freeText);
  const updateFields = useWizardStore((s) => s.updateFields);

  const [errors, setErrors] = useState({});
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handlePointer = (e) => {
      if (!dropdownRef.current?.contains(e.target)) setDropdownOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [dropdownOpen]);

  const selectedPriorities = Array.isArray(healthPriorities)
    ? healthPriorities
    : [];
  const bioValue = String(freeText ?? "");

  function togglePriority(option) {
    const next = selectedPriorities.includes(option)
      ? selectedPriorities.filter((item) => item !== option)
      : [...selectedPriorities, option];
    updateFields({ healthPriorities: next });
    if (next.length > 0 && errors.healthPriorities) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.healthPriorities;
        return copy;
      });
    }
  }

  function handleBioChange(value) {
    updateFields({ freeText: value });
    if (value.length <= MAX_BIO_LENGTH && errors.freeText) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy.freeText;
        return copy;
      });
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    if (isSaving) return;
    const nextErrors = validatePriorities({
      healthPriorities: selectedPriorities,
      freeText: bioValue,
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    onSubmit?.();
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      noValidate
      className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
    >
      <h2 className="text-xl font-extrabold text-[#142D4E]">
        Care priorities &amp; bio
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Tell employers what matters to you and how you work.
      </p>
      <p className="mt-3 text-xs font-medium text-slate-500">
        * Required fields
      </p>

      {saveError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {saveError}
        </div>
      )}

      <div className="mt-5 space-y-4">
        <div ref={dropdownRef} className="relative">
          <label
            id="wizard-priorities-label"
            htmlFor="wizard-priorities-btn"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Clinical care priorities *
          </label>
          <button
            id="wizard-priorities-btn"
            type="button"
            disabled={isSaving}
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            aria-invalid={Boolean(errors.healthPriorities)}
            aria-describedby={
              errors.healthPriorities ? "wizard-priorities-error" : undefined
            }
            aria-labelledby="wizard-priorities-label wizard-priorities-btn"
            onClick={() => setDropdownOpen((open) => !open)}
            className={`${CONTROL_BASE} ${errors.healthPriorities ? CONTROL_ERROR : CONTROL_VALID} flex h-11 items-center justify-between gap-2 text-left`}
          >
            <span
              className={`truncate ${selectedPriorities.length > 0 ? "text-[#142D4E]" : "text-slate-400"}`}
            >
              {selectedPriorities.length > 0
                ? selectedPriorities.join(", ")
                : "Select clinical care priorities"}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {dropdownOpen && (
            <div
              role="group"
              aria-label="Clinical care priorities"
              className="absolute z-20 mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white p-2 shadow-lg sm:w-80"
            >
              {HEALTH_PRIORITY_OPTIONS.map((priority) => {
                const checked = selectedPriorities.includes(priority);
                return (
                  <label
                    key={priority}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-[#142D4E] hover:bg-[#F5F8FC]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePriority(priority)}
                      className="accent-[#0F766E]"
                    />
                    <span>{priority}</span>
                  </label>
                );
              })}
            </div>
          )}

          {errors.healthPriorities && (
            <p
              id="wizard-priorities-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.healthPriorities}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-bio"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Professional bio
          </label>
          <textarea
            id="wizard-bio"
            rows={4}
            maxLength={MAX_BIO_LENGTH}
            value={bioValue}
            onChange={(e) => handleBioChange(e.target.value)}
            placeholder="Describe your clinical focus, shifts or teamwork style (optional)"
            aria-invalid={Boolean(errors.freeText)}
            aria-describedby="wizard-bio-hint"
            disabled={isSaving}
            className={`${CONTROL_BASE} ${errors.freeText ? CONTROL_ERROR : CONTROL_VALID} py-2.5`}
          />
          <div className="mt-1 flex items-center justify-between gap-2 text-xs">
            <span
              id="wizard-bio-hint"
              className={
                errors.freeText ? "font-medium text-red-600" : "text-slate-500"
              }
            >
              {errors.freeText ||
                `Keep your bio under ${MAX_BIO_LENGTH} characters.`}
            </span>
            <span className="tabular-nums text-slate-400">
              {bioValue.length}/{MAX_BIO_LENGTH}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onBack?.()}
            className="h-11 rounded-lg border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] disabled:opacity-60"
          >
            Back
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSaveAndExit?.()}
            className="h-11 rounded-lg border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] disabled:opacity-60"
          >
            {isSaving ? "Saving..." : "Save & exit"}
          </button>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="h-11 rounded-lg bg-[#142D4E] px-5 text-sm font-bold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Save preferences"}
        </button>
      </div>
    </form>
  );
}
