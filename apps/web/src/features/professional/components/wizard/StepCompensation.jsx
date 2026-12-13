import { useWizardStore } from "@/store/useWizardStore";

const INPUT_BASE =
  "h-11 w-full rounded-lg border bg-white px-3 text-sm text-[#142D4E] placeholder:text-slate-400 transition focus:outline-none focus:ring-4";
const INPUT_VALID =
  "border-[#E7EFF7] hover:border-slate-300 focus:border-[#18A999] focus:ring-[#18A999]/15";
const INPUT_ERROR =
  "border-red-500 text-red-700 focus:border-red-500 focus:ring-red-500/15";

export function validateCompensation(values) {
  const errors = {};
  const minStr = String(values.salaryMin ?? "").trim();
  const maxStr = String(values.salaryMax ?? "").trim();

  if (minStr === "") {
    errors.salaryMin = "Enter a minimum monthly salary.";
  } else {
    const minNum = Number(minStr);
    if (Number.isNaN(minNum) || minNum <= 0) {
      errors.salaryMin = "Enter a salary greater than zero.";
    }
  }

  if (maxStr !== "") {
    const maxNum = Number(maxStr);
    if (Number.isNaN(maxNum) || maxNum <= 0) {
      errors.salaryMax = "Enter a salary greater than zero.";
    } else if (
      minStr !== "" &&
      !Number.isNaN(Number(minStr)) &&
      maxNum < Number(minStr)
    ) {
      errors.salaryMax = "Maximum salary cannot be below minimum salary.";
    }
  }

  return errors;
}

export default function StepCompensation({
  errors = {},
  onClearError,
  disabled = false,
}) {
  const salaryMin = useWizardStore((s) => s.values.salaryMin);
  const salaryMax = useWizardStore((s) => s.values.salaryMax);
  const updateFields = useWizardStore((s) => s.updateFields);

  function handleChange(field, value) {
    updateFields({ [field]: value });
    onClearError?.(field);
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label
          htmlFor="wizard-salary-min"
          className="mb-1.5 block text-xs font-bold text-[#142D4E]"
        >
          Minimum monthly salary (ETB) *
        </label>
        <input
          id="wizard-salary-min"
          type="number"
          inputMode="numeric"
          step="any"
          value={salaryMin}
          onChange={(e) => handleChange("salaryMin", e.target.value)}
          placeholder="28000"
          aria-invalid={Boolean(errors.salaryMin)}
          aria-describedby={
            errors.salaryMin ? "wizard-salary-min-error" : undefined
          }
          disabled={disabled}
          className={`${INPUT_BASE} ${errors.salaryMin ? INPUT_ERROR : INPUT_VALID}`}
        />
        {errors.salaryMin && (
          <p
            id="wizard-salary-min-error"
            role="alert"
            className="mt-1 text-xs font-medium text-red-600"
          >
            {errors.salaryMin}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="wizard-salary-max"
          className="mb-1.5 block text-xs font-bold text-[#142D4E]"
        >
          Maximum monthly salary (ETB)
        </label>
        <input
          id="wizard-salary-max"
          type="number"
          inputMode="numeric"
          step="any"
          value={salaryMax}
          onChange={(e) => handleChange("salaryMax", e.target.value)}
          placeholder="Optional"
          aria-invalid={Boolean(errors.salaryMax)}
          aria-describedby={
            errors.salaryMax ? "wizard-salary-max-error" : undefined
          }
          disabled={disabled}
          className={`${INPUT_BASE} ${errors.salaryMax ? INPUT_ERROR : INPUT_VALID}`}
        />
        {errors.salaryMax && (
          <p
            id="wizard-salary-max-error"
            role="alert"
            className="mt-1 text-xs font-medium text-red-600"
          >
            {errors.salaryMax}
          </p>
        )}
      </div>
    </div>
  );
}
