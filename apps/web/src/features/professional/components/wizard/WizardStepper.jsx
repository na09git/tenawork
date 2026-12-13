import { Check } from "lucide-react";
import { WIZARD_STEPS } from "../../constants/preferenceOptions";

export default function WizardStepper({ currentStep = 1, onStepSelect }) {
  const total = WIZARD_STEPS.length;
  const percent = Math.round((currentStep / total) * 100);

  return (
    <nav
      aria-label="Preferences progress"
      className="rounded-xl border border-[#E7EFF7] bg-white p-4 sm:p-5"
    >
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="text-[#142D4E]">
          Step {currentStep} of {total}
        </span>
        <span className="text-[#0F766E]">{percent}%</span>
      </div>

      <ol className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
        {WIZARD_STEPS.map((step) => {
          const isCompleted = step.id < currentStep;
          const isCurrent = step.id === currentStep;
          const canNavigate =
            typeof onStepSelect === "function" && step.id < currentStep;

          return (
            <li key={step.id} className="min-w-0">
              <div
                aria-hidden="true"
                className={`h-1.5 w-full rounded-full transition-colors ${
                  isCompleted || isCurrent ? "bg-[#18A999]" : "bg-[#E7EFF7]"
                }`}
              />
              {canNavigate ? (
                <button
                  type="button"
                  onClick={() => onStepSelect(step.id)}
                  className="mt-2 hidden w-full items-center gap-1.5 text-left text-xs font-medium text-slate-600 transition hover:text-[#142D4E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#18A999] sm:flex"
                >
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                    strokeWidth={2.5}
                  />
                  <span className="truncate">{step.label}</span>
                </button>
              ) : (
                <div
                  aria-current={isCurrent ? "step" : undefined}
                  className={`mt-2 hidden items-center gap-1.5 text-xs sm:flex ${
                    isCurrent
                      ? "font-bold text-[#0F766E]"
                      : "font-medium text-slate-400"
                  }`}
                >
                  {isCompleted && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                      strokeWidth={2.5}
                    />
                  )}
                  <span className="truncate">{step.label}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
