import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  CERTIFICATION_OPTIONS,
  PROFESSION_OPTIONS,
  QUALIFICATION_OPTIONS,
  YEARS_EXPERIENCE_OPTIONS,
} from "../../constants/preferenceOptions";
import {
  buildSelectOptionsWithLegacy,
  canonicalizeTaxonomyValue,
  useTaxonomy,
} from "@/hooks/useTaxonomy.js";
import { useWizardStore } from "@/store/useWizardStore";

const SELECT_BASE =
  "h-11 w-full rounded-lg border bg-white px-3 text-sm text-[#142D4E] transition focus:outline-none focus:ring-4";
const SELECT_VALID =
  "border-[#E7EFF7] hover:border-slate-300 focus:border-[#18A999] focus:ring-[#18A999]/15";
const SELECT_ERROR =
  "border-red-500 focus:border-red-500 focus:ring-red-500/15";

const REQUIRED_FIELDS = [
  ["profession", "Select your profession."],
  ["highestQualification", "Select your highest qualification."],
  ["clinicalSpecialty", "Select your clinical specialty."],
  ["yearsExperience", "Select your years of experience."],
  ["professionalLicense", "Select your professional license status."],
];

export default function StepQualifications({
  onNext,
  onSaveAndExit,
  isSaving = false,
  saveError = null,
}) {
  const values = useWizardStore((s) => s.values);
  const updateFields = useWizardStore((s) => s.updateFields);
  const [errors, setErrors] = useState({});
  const [certOpen, setCertOpen] = useState(false);
  const certRef = useRef(null);

  const {
    terms: specialtyTerms,
    options: specialtyNames,
    isFallback: specialtyFallback,
  } = useTaxonomy("specialty");
  const {
    terms: licenseTerms,
    options: licenseNames,
    isFallback: licenseFallback,
  } = useTaxonomy("license_type");

  // Canonicalize persisted draft / existing profile synonyms & merged terms to active canonical names
  useEffect(() => {
    if (specialtyFallback || !values.clinicalSpecialty) return;
    const canonical = canonicalizeTaxonomyValue(
      values.clinicalSpecialty,
      specialtyTerms,
    );
    if (canonical && canonical !== values.clinicalSpecialty) {
      updateFields({ clinicalSpecialty: canonical });
    }
  }, [specialtyFallback, specialtyTerms, values.clinicalSpecialty, updateFields]);

  useEffect(() => {
    if (licenseFallback || !values.professionalLicense) return;
    const canonical = canonicalizeTaxonomyValue(
      values.professionalLicense,
      licenseTerms,
    );
    if (canonical && canonical !== values.professionalLicense) {
      updateFields({ professionalLicense: canonical });
    }
  }, [licenseFallback, licenseTerms, values.professionalLicense, updateFields]);

  const specialtyOptions = useMemo(
    () => buildSelectOptionsWithLegacy(specialtyNames, values.clinicalSpecialty),
    [specialtyNames, values.clinicalSpecialty],
  );
  const licenseOptions = useMemo(
    () => buildSelectOptionsWithLegacy(licenseNames, values.professionalLicense),
    [licenseNames, values.professionalLicense],
  );

  useEffect(() => {
    if (!certOpen) return;
    const handlePointer = (e) => {
      if (!certRef.current?.contains(e.target)) {
        setCertOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setCertOpen(false);
    };
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [certOpen]);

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

  function toggleCertification(cert) {
    const current = Array.isArray(values.certifications)
      ? values.certifications
      : [];
    const next = current.includes(cert)
      ? current.filter((item) => item !== cert)
      : [...current, cert];
    updateFields({ certifications: next });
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

  const selectedCerts = Array.isArray(values.certifications)
    ? values.certifications
    : [];

  return (
    <form
      onSubmit={handleContinue}
      noValidate
      className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
    >
      <h2 className="text-xl font-extrabold text-[#142D4E]">Qualifications</h2>
      <p className="mt-1 text-sm text-slate-500">
        Start with your clinical role, credentials and experience.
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
            htmlFor="wizard-profession"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Profession *
          </label>
          <select
            id="wizard-profession"
            value={values.profession}
            onChange={(e) => handleFieldChange("profession", e.target.value)}
            aria-invalid={Boolean(errors.profession)}
            aria-describedby={
              errors.profession ? "wizard-profession-error" : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.profession ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select profession</option>
            {PROFESSION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {errors.profession && (
            <p
              id="wizard-profession-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.profession}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-qualification"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Highest qualification *
          </label>
          <select
            id="wizard-qualification"
            value={values.highestQualification}
            onChange={(e) =>
              handleFieldChange("highestQualification", e.target.value)
            }
            aria-invalid={Boolean(errors.highestQualification)}
            aria-describedby={
              errors.highestQualification
                ? "wizard-qualification-error"
                : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.highestQualification ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select qualification</option>
            {QUALIFICATION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          {errors.highestQualification && (
            <p
              id="wizard-qualification-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.highestQualification}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-specialty"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Clinical specialty *
          </label>
          <select
            id="wizard-specialty"
            value={values.clinicalSpecialty}
            onChange={(e) =>
              handleFieldChange("clinicalSpecialty", e.target.value)
            }
            aria-invalid={Boolean(errors.clinicalSpecialty)}
            aria-describedby={
              errors.clinicalSpecialty ? "wizard-specialty-error" : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.clinicalSpecialty ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select specialty</option>
            {specialtyOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.clinicalSpecialty && (
            <p
              id="wizard-specialty-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.clinicalSpecialty}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-experience"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Years of experience *
          </label>
          <select
            id="wizard-experience"
            value={values.yearsExperience}
            onChange={(e) =>
              handleFieldChange("yearsExperience", e.target.value)
            }
            aria-invalid={Boolean(errors.yearsExperience)}
            aria-describedby={
              errors.yearsExperience ? "wizard-experience-error" : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.yearsExperience ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select years</option>
            {YEARS_EXPERIENCE_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {errors.yearsExperience && (
            <p
              id="wizard-experience-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.yearsExperience}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="wizard-license"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Professional license *
          </label>
          <select
            id="wizard-license"
            value={values.professionalLicense}
            onChange={(e) =>
              handleFieldChange("professionalLicense", e.target.value)
            }
            aria-invalid={Boolean(errors.professionalLicense)}
            aria-describedby={
              errors.professionalLicense ? "wizard-license-error" : undefined
            }
            disabled={isSaving}
            className={`${SELECT_BASE} ${errors.professionalLicense ? SELECT_ERROR : SELECT_VALID}`}
          >
            <option value="">Select license status</option>
            {licenseOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {errors.professionalLicense && (
            <p
              id="wizard-license-error"
              role="alert"
              className="mt-1 text-xs font-medium text-red-600"
            >
              {errors.professionalLicense}
            </p>
          )}
        </div>

        <div ref={certRef} className="relative">
          <label
            id="wizard-certifications-label"
            htmlFor="wizard-certifications-btn"
            className="mb-1.5 block text-xs font-bold text-[#142D4E]"
          >
            Certifications
          </label>
          <button
            id="wizard-certifications-btn"
            type="button"
            disabled={isSaving}
            aria-expanded={certOpen}
            aria-haspopup="listbox"
            aria-labelledby="wizard-certifications-label wizard-certifications-btn"
            onClick={() => setCertOpen((open) => !open)}
            className={`${SELECT_BASE} ${SELECT_VALID} flex items-center justify-between gap-2 text-left`}
          >
            <span
              className={`truncate ${selectedCerts.length > 0 ? "text-[#142D4E]" : "text-slate-400"}`}
            >
              {selectedCerts.length > 0
                ? selectedCerts.join(", ")
                : "Select certifications (optional)"}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {certOpen && (
            <div
              role="group"
              aria-label="Certifications"
              className="absolute z-20 mt-1 w-full rounded-lg border border-[#E7EFF7] bg-white p-2 shadow-lg"
            >
              {CERTIFICATION_OPTIONS.map((cert) => {
                const checked = selectedCerts.includes(cert);
                return (
                  <label
                    key={cert}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-[#142D4E] hover:bg-[#F5F8FC]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCertification(cert)}
                      className="accent-[#0F766E]"
                    />
                    <span>{cert}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onSaveAndExit?.()}
          className="h-11 rounded-lg border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] disabled:opacity-60"
        >
          {isSaving ? "Saving..." : "Save & exit"}
        </button>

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
