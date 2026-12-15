import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { DEFAULT_CITY_OPTIONS } from "../../constants/preferenceOptions";
import {
  buildMultiSelectOptionsWithLegacy,
  canonicalizeTaxonomyList,
  useTaxonomy,
} from "@/hooks/useTaxonomy.js";
import { useWizardStore } from "@/store/useWizardStore";

const CONTROL_BASE =
  "h-11 w-full rounded-lg border bg-white px-3 text-sm text-[#142D4E] transition focus:outline-none focus:ring-4";
const CONTROL_VALID =
  "border-[#E7EFF7] hover:border-slate-300 focus:border-[#18A999] focus:ring-[#18A999]/15";
const CONTROL_ERROR =
  "border-red-500 focus:border-red-500 focus:ring-red-500/15";

export function validateLocationLangs(values) {
  const errors = {};
  if (!String(values.location ?? "").trim()) {
    errors.location = "Select your preferred location.";
  }
  if (!Array.isArray(values.languages) || values.languages.length === 0) {
    errors.languages = "Select at least one language.";
  }
  return errors;
}

export default function StepLocationLangs({
  cities = DEFAULT_CITY_OPTIONS,
  errors = {},
  onClearError,
  disabled = false,
}) {
  const location = useWizardStore((s) => s.values.location);
  const willingToRelocate = useWizardStore((s) => s.values.willingToRelocate);
  const languages = useWizardStore((s) => s.values.languages);
  const updateFields = useWizardStore((s) => s.updateFields);

  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);
  const {
    terms: languageTerms,
    options: languageNames,
    isFallback: languageFallback,
  } = useTaxonomy("language");

  useEffect(() => {
    if (!langOpen) return;
    const handlePointer = (e) => {
      if (!langRef.current?.contains(e.target)) setLangOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setLangOpen(false);
    };
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [langOpen]);

  const cityOptions = Array.from(
    new Set([
      ...DEFAULT_CITY_OPTIONS,
      ...(Array.isArray(cities) ? cities.filter(Boolean) : []),
      ...(location ? [location] : []),
    ]),
  );

  const selectedLanguages = useMemo(
    () => (Array.isArray(languages) ? languages : []),
    [languages],
  );

  // Canonicalize synonyms / merged names and de-duplicate when live taxonomy loads
  useEffect(() => {
    if (languageFallback || selectedLanguages.length === 0) return;
    const canonicalized = canonicalizeTaxonomyList(selectedLanguages, languageTerms);
    if (JSON.stringify(canonicalized) !== JSON.stringify(selectedLanguages)) {
      updateFields({ languages: canonicalized });
    }
  }, [languageFallback, languageTerms, selectedLanguages, updateFields]);

  const languageOptions = useMemo(
    () => buildMultiSelectOptionsWithLegacy(languageNames, selectedLanguages),
    [languageNames, selectedLanguages],
  );

  function toggleLanguage(lang) {
    const exists = selectedLanguages.some(
      (item) => item.toLowerCase() === lang.toLowerCase(),
    );
    const next = exists
      ? selectedLanguages.filter((item) => item.toLowerCase() !== lang.toLowerCase())
      : canonicalizeTaxonomyList([...selectedLanguages, lang], languageTerms);
    updateFields({ languages: next });
    if (next.length > 0) {
      onClearError?.("languages");
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label
          htmlFor="wizard-location"
          className="mb-1.5 block text-xs font-bold text-[#142D4E]"
        >
          Preferred location *
        </label>
        <select
          id="wizard-location"
          value={location}
          onChange={(e) => {
            updateFields({ location: e.target.value });
            onClearError?.("location");
          }}
          aria-invalid={Boolean(errors.location)}
          aria-describedby={
            errors.location ? "wizard-location-error" : undefined
          }
          disabled={disabled}
          className={`${CONTROL_BASE} ${errors.location ? CONTROL_ERROR : CONTROL_VALID}`}
        >
          <option value="">Select city</option>
          {cityOptions.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
        {errors.location && (
          <p
            id="wizard-location-error"
            role="alert"
            className="mt-1 text-xs font-medium text-red-600"
          >
            {errors.location}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="wizard-relocate"
          className="mb-1.5 block text-xs font-bold text-[#142D4E]"
        >
          Willing to relocate?
        </label>
        <select
          id="wizard-relocate"
          value={willingToRelocate ? "true" : "false"}
          onChange={(e) =>
            updateFields({ willingToRelocate: e.target.value === "true" })
          }
          disabled={disabled}
          className={`${CONTROL_BASE} ${CONTROL_VALID}`}
        >
          <option value="false">No, keep recommendations local</option>
          <option value="true">Yes, open to relocating</option>
        </select>
      </div>

      <div ref={langRef} className="relative sm:col-span-2">
        <label
          id="wizard-languages-label"
          htmlFor="wizard-languages-btn"
          className="mb-1.5 block text-xs font-bold text-[#142D4E]"
        >
          Languages *
        </label>
        <button
          id="wizard-languages-btn"
          type="button"
          disabled={disabled}
          aria-expanded={langOpen}
          aria-haspopup="listbox"
          aria-invalid={Boolean(errors.languages)}
          aria-describedby={
            errors.languages ? "wizard-languages-error" : undefined
          }
          aria-labelledby="wizard-languages-label wizard-languages-btn"
          onClick={() => setLangOpen((open) => !open)}
          className={`${CONTROL_BASE} ${errors.languages ? CONTROL_ERROR : CONTROL_VALID} flex items-center justify-between gap-2 text-left`}
        >
          <span
            className={`truncate ${selectedLanguages.length > 0 ? "text-[#142D4E]" : "text-slate-400"}`}
          >
            {selectedLanguages.length > 0
              ? selectedLanguages.join(", ")
              : "Select languages"}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
        </button>

        {langOpen && (
          <div
            role="group"
            aria-label="Languages"
            className="absolute z-20 mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white p-2 shadow-lg sm:w-80"
          >
            {languageOptions.map((opt) => {
              const checked = selectedLanguages.some(
                (item) => item.toLowerCase() === opt.value.toLowerCase(),
              );
              return (
                <label
                  key={opt.value}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-[#142D4E] hover:bg-[#F5F8FC]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleLanguage(opt.value)}
                    className="accent-[#0F766E]"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        )}

        {errors.languages && (
          <p
            id="wizard-languages-error"
            role="alert"
            className="mt-1 text-xs font-medium text-red-600"
          >
            {errors.languages}
          </p>
        )}
      </div>
    </div>
  );
}
