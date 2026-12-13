import { useState } from "react";
import {
  CULTURE_OPTIONS,
  INSTITUTION_TYPE_OPTIONS,
  SHIFT_OPTIONS,
  WORK_MODE_OPTIONS,
  WORK_TYPE_OPTIONS,
} from "../../constants/preferenceOptions";
import { useWizardStore } from "@/store/useWizardStore";

const SELECT_BASE =
  "h-11 w-full rounded-lg border bg-white px-3 text-sm text-[#142D4E] transition focus:outline-none focus:ring-4";
const SELECT_VALID =
  "border-[#E7EFF7] hover:border-slate-300 focus:border-[#18A999] focus:ring-[#18A999]/15";
const SELECT_ERROR =
  "border-red-500 focus:border-red-500 focus:ring-red-500/15";

const REQUIRED_FIELDS = [
  ["workType", "Select your preferred employment type."],
  ["preferredShifts", "Select your preferred shifts."],
  ["institutionType", "Select your preferred institution type."],
  ["workMode", "Select your preferred work mode."],
];

export default function StepWorkPrefs({
  onBack,
  onNext,
  onSaveAndExit,
  isSaving = false,
  saveError = null,
}) {
  const values = useWizardStore((s) => s.values);
  const updateFields = useWizardStore((s) => s.updateFields);
  const [errors, setErrors] = useState({});

  function handleFieldChange(field, value) {
    updateFields({ [field]: value });
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validateStep() {
    const nextErrors = {};
    for (const [field, message] of REQUIRED_FIELDS) {
      const val = values[field];
      if (val === undefined || val === null || String(val).trim() === "") {
        nextErrors[field] = message;
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleContinue(e) {
    e.preventDefault();
    if (!validateStep()) return;
    onNext?.();
  }

  return (
    <form
      onSubmit={handleContinue}
      noValidate
      className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
    >
      <h2 className="text-xl font-extrabold text-[#142D4E]">
        Work &amp; institutions
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Choose the settings and work arrangements you prefer.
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

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="wizard-work-type"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Employment type *
          </label>
          <select
            id="wizard-work-type"
            value={values.workType}
            onChange={(e) => handleFieldChange("workType", e.target.value)}
            aria-invalid={Boolean(errors.workType)}
            aria-describedby={
              errors.workType ? "wizard-work-type-error" : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.workType ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select employment type</option>
            {WORK_TYPE_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {errors.workType && (
            <p
              id="wizard-work-type-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.workType}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-preferred-shifts"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Preferred shifts *
          </label>
          <select
            id="wizard-preferred-shifts"
            value={values.preferredShifts}
            onChange={(e) =>
              handleFieldChange("preferredShifts", e.target.value)
            }
            aria-invalid={Boolean(errors.preferredShifts)}
            aria-describedby={
              errors.preferredShifts
                ? "wizard-preferred-shifts-error"
                : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.preferredShifts ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select preferred shifts</option>
            {SHIFT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {errors.preferredShifts && (
            <p
              id="wizard-preferred-shifts-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.preferredShifts}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-institution-type"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Institution type *
          </label>
          <select
            id="wizard-institution-type"
            value={values.institutionType}
            onChange={(e) =>
              handleFieldChange("institutionType", e.target.value)
            }
            aria-invalid={Boolean(errors.institutionType)}
            aria-describedby={
              errors.institutionType
                ? "wizard-institution-type-error"
                : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.institutionType ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select institution type</option>
            {INSTITUTION_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {errors.institutionType && (
            <p
              id="wizard-institution-type-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.institutionType}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-work-mode"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Work mode *
          </label>
          <select
            id="wizard-work-mode"
            value={values.workMode}
            onChange={(e) => handleFieldChange("workMode", e.target.value)}
            aria-invalid={Boolean(errors.workMode)}
            aria-describedby={
              errors.workMode ? "wizard-work-mode-error" : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.workMode ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select work mode</option>
            {WORK_MODE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {errors.workMode && (
            <p
              id="wizard-work-mode-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.workMode}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="wizard-culture"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Preferred team culture
          </label>
          <select
            id="wizard-culture"
            value={values.culture}
            onChange={(e) => handleFieldChange("culture", e.target.value)}
            disabled={isSaving}
            className={`${SELECT_BASE} ${SELECT_VALID}`}
          >
            <option value="">Select team culture (optional)</option>
            {CULTURE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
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
          Continue
        </button>
      </div>
    </form>
  );
}
