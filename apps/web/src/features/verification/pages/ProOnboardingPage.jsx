import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import TenaWorkLogo from "@/assets/icons/TenaWorkLogo.jsx";
import {
  DEFAULT_CITY_OPTIONS,
  HEALTH_PRIORITY_OPTIONS,
  INSTITUTION_TYPE_OPTIONS,
  PROFESSION_OPTIONS,
  QUALIFICATION_OPTIONS,
  SHIFT_OPTIONS,
  WORK_MODE_OPTIONS,
  WORK_TYPE_OPTIONS,
  YEARS_EXPERIENCE_OPTIONS,
} from "@/features/professional/constants/preferenceOptions.js";
import {
  buildMultiSelectOptionsWithLegacy,
  buildSelectOptionsWithLegacy,
  canonicalizeTaxonomyList,
  canonicalizeTaxonomyValue,
  useTaxonomy,
} from "@/hooks/useTaxonomy.js";
import { getErrorMessage } from "@/services/apiClient.js";
import { updateEmployeeProfile } from "@/services/employeeService.js";
import { submitVerificationDocuments } from "@/services/verificationService.js";
import { useAuthStore } from "@/store/useAuthStore.js";
import { useProfileStore } from "@/store/useProfileStore.js";
import { getSafeInternalPath } from "@/utils/safeRedirect.js";
import DocumentDropzone from "../components/DocumentDropzone.jsx";

const STEP_LABELS = [
  "Clinical Credentials & License",
  "Location, Salary & Preferences",
  "Upload License for Verification",
];

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-[#E7EFF7] bg-white px-3.5 text-sm text-[#142D4E] focus:border-[#18A999] focus:outline-none focus:ring-4 focus:ring-[#18A999]/15";

export default function ProOnboardingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath =
    getSafeInternalPath(params.get("next"), "/pro/dashboard") || "/pro/dashboard";

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Step 1
  const [profession, setProfession] = useState("");
  const [highestQualification, setHighestQualification] = useState("");
  const [clinicalSpecialty, setClinicalSpecialty] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [professionalLicense, setProfessionalLicense] = useState("");

  // Step 2
  const [location, setLocation] = useState("Addis Ababa");
  const [workType, setWorkType] = useState("Full-time");
  const [preferredShifts, setPreferredShifts] = useState("Day shifts");
  const [workMode, setWorkMode] = useState("On-site");
  const [institutionType, setInstitutionType] = useState("Hospital");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [languages, setLanguages] = useState(["Amharic", "English"]);
  const [healthPriorities, setHealthPriorities] = useState(["Primary Care"]);

  // Step 3
  const [licenseNumber, setLicenseNumber] = useState("");
  const [licenseExpiryDate, setLicenseExpiryDate] = useState("");
  const [licenseFile, setLicenseFile] = useState(null);
  const [degreeFile, setDegreeFile] = useState(null);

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
  const {
    terms: languageTerms,
    options: languageNames,
    isFallback: languageFallback,
  } = useTaxonomy("language");

  useEffect(() => {
    if (specialtyFallback || !clinicalSpecialty) return;
    const canonical = canonicalizeTaxonomyValue(clinicalSpecialty, specialtyTerms);
    if (canonical && canonical !== clinicalSpecialty) {
      setClinicalSpecialty(canonical);
    }
  }, [specialtyFallback, specialtyTerms, clinicalSpecialty]);

  useEffect(() => {
    if (licenseFallback || !professionalLicense) return;
    const canonical = canonicalizeTaxonomyValue(professionalLicense, licenseTerms);
    if (canonical && canonical !== professionalLicense) {
      setProfessionalLicense(canonical);
    }
  }, [licenseFallback, licenseTerms, professionalLicense]);

  useEffect(() => {
    if (languageFallback || languages.length === 0) return;
    const canonicalized = canonicalizeTaxonomyList(languages, languageTerms);
    if (JSON.stringify(canonicalized) !== JSON.stringify(languages)) {
      setLanguages(canonicalized);
    }
  }, [languageFallback, languageTerms, languages]);

  const specialtyOptions = useMemo(
    () => buildSelectOptionsWithLegacy(specialtyNames, clinicalSpecialty),
    [specialtyNames, clinicalSpecialty],
  );
  const licenseOptions = useMemo(
    () => buildSelectOptionsWithLegacy(licenseNames, professionalLicense),
    [licenseNames, professionalLicense],
  );
  const languageOptions = useMemo(
    () => buildMultiSelectOptionsWithLegacy(languageNames, languages),
    [languageNames, languages],
  );

  function toggleArrayValue(list, setter, item) {
    if (list.includes(item)) {
      setter(list.filter((v) => v !== item));
    } else {
      setter([...list, item]);
    }
  }

  function syncSavedProfile(saved) {
    if (!saved) return;
    const currentUser = useAuthStore.getState().user;
    useProfileStore
      .getState()
      .setProfileData(saved, currentUser?.id ?? null, { notFound: false });
    useAuthStore.getState().updateUser({
      profileCompletion: saved.profileCompletion,
      clinical_specialty: saved.clinical_specialty,
    });
  }

  async function handleStep1Next(e) {
    e.preventDefault();
    if (saving) return;
    if (
      !profession ||
      !highestQualification ||
      !clinicalSpecialty ||
      yearsExperience === "" ||
      !professionalLicense
    ) {
      setError("Please fill in all clinical credential fields.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await updateEmployeeProfile({
        profession,
        highestQualification,
        clinicalSpecialty,
        yearsExperience: Number(yearsExperience),
        professionalLicense,
      });
      syncSavedProfile(saved);
      setStep(2);
    } catch (err) {
      setError(getErrorMessage(err) || "Could not save credentials.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStep2Next(e) {
    e.preventDefault();
    if (saving) return;

    const minNum = Number(salaryMin);
    const maxNum = salaryMax !== "" ? Number(salaryMax) : null;
    if (!location.trim()) {
      setError("Please select your city or location.");
      return;
    }
    if (!salaryMin || Number.isNaN(minNum) || minNum <= 0) {
      setError("Minimum monthly salary (ETB) must be greater than 0.");
      return;
    }
    if (maxNum !== null && (Number.isNaN(maxNum) || maxNum < minNum)) {
      setError("Maximum salary cannot be lower than minimum salary.");
      return;
    }
    if (languages.length === 0) {
      setError("Please select at least one language.");
      return;
    }
    if (healthPriorities.length === 0) {
      setError("Please select at least one care priority.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const updated = await updateEmployeeProfile({
        profession,
        highestQualification,
        clinicalSpecialty,
        yearsExperience: Number(yearsExperience),
        professionalLicense,
        location: location.trim(),
        workType,
        preferredShifts,
        workMode,
        institutionType,
        salaryMin: minNum,
        salaryMax: maxNum,
        languages,
        healthPriorities,
        isComplete: true,
      });
      syncSavedProfile(updated);
      setStep(3);
    } catch (err) {
      setError(getErrorMessage(err) || "Could not save work preferences.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStep3Submit(e) {
    e.preventDefault();
    if (saving) return;

    if (!licenseNumber.trim()) {
      setError("Practicing license number is required.");
      return;
    }
    if (!licenseExpiryDate) {
      setError("License expiry date is required.");
      return;
    }
    if (!licenseFile) {
      setError("Please attach your EFDA or Regional Health Bureau license file.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("license_number", licenseNumber.trim());
      formData.append("license_expiry_date", licenseExpiryDate);
      formData.append("license_document", licenseFile);
      if (degreeFile) formData.append("degree_document", degreeFile);

      await submitVerificationDocuments(formData);
      navigate(nextPath, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err) || "Could not upload verification files.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] px-4 py-6 text-[#142D4E] sm:px-6 lg:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link to="/" aria-label="TenaWork home">
            <TenaWorkLogo className="h-8" />
          </Link>
          <button
            type="button"
            onClick={() => navigate(nextPath, { replace: true })}
            className="text-xs font-bold text-[#0F766E] hover:underline sm:text-sm"
          >
            Skip for now, verify later →
          </button>
        </div>

        <header className="rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-6">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDF5F0] px-2.5 py-1 text-xs font-extrabold text-[#0F6E64]">
            <Stethoscope className="h-3.5 w-3.5" aria-hidden="true" />
            Professional Onboarding
          </div>
          <h1 className="mt-2.5 text-xl font-extrabold text-[#142D4E] sm:text-2xl">
            Set up your clinical profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Complete these quick steps to get accurate AI job matches and earn your Verified badge.
          </p>

          <ol className="mt-5 grid gap-2 sm:grid-cols-3">
            {STEP_LABELS.map((label, idx) => {
              const num = idx + 1;
              const active = step === num;
              const done = step > num;
              return (
                <li
                  key={label}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold ${
                    active
                      ? "border-[#18A999] bg-[#DDF5F0]/50 text-[#142D4E]"
                      : done
                        ? "border-[#E7EFF7] bg-[#F5F8FC] text-[#0F766E]"
                        : "border-[#E7EFF7] bg-white text-slate-400"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                      done
                        ? "bg-[#18A999] text-white"
                        : active
                          ? "bg-[#142D4E] text-white"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" /> : num}
                  </span>
                  <span className="truncate">{label}</span>
                </li>
              );
            })}
          </ol>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {step === 1 && (
          <form
            onSubmit={handleStep1Next}
            className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7"
          >
            <h2 className="text-lg font-extrabold text-[#142D4E]">
              1. Clinical Credentials &amp; License
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="onb-profession"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Profession *
                </label>
                <select
                  id="onb-profession"
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select profession</option>
                  {PROFESSION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onb-qual"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Highest Qualification *
                </label>
                <select
                  id="onb-qual"
                  value={highestQualification}
                  onChange={(e) => setHighestQualification(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select qualification</option>
                  {QUALIFICATION_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onb-specialty"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Clinical Specialty *
                </label>
                <select
                  id="onb-specialty"
                  value={clinicalSpecialty}
                  onChange={(e) => setClinicalSpecialty(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select specialty</option>
                  {specialtyOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onb-exp"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Years of Experience *
                </label>
                <select
                  id="onb-exp"
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Select experience</option>
                  {YEARS_EXPERIENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="onb-license-status"
                className="mb-1.5 block text-sm font-bold text-[#142D4E]"
              >
                License Status *
              </label>
              <select
                id="onb-license-status"
                value={professionalLicense}
                onChange={(e) => setProfessionalLicense(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Select license status</option>
                {licenseOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => navigate(nextPath, { replace: true })}
                className="text-sm font-bold text-slate-500 hover:text-[#142D4E]"
              >
                Skip for now
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18A999] px-5 text-sm font-bold text-white transition hover:bg-[#0F8F82] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save &amp; Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form
            onSubmit={handleStep2Next}
            className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7"
          >
            <h2 className="text-lg font-extrabold text-[#142D4E]">
              2. Location, Salary &amp; Work Preferences
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="onb-city"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Preferred City *
                </label>
                <select
                  id="onb-city"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {DEFAULT_CITY_OPTIONS.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onb-inst"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Facility Type *
                </label>
                <select
                  id="onb-inst"
                  value={institutionType}
                  onChange={(e) => setInstitutionType(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {INSTITUTION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onb-worktype"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Employment Type *
                </label>
                <select
                  id="onb-worktype"
                  value={workType}
                  onChange={(e) => setWorkType(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {WORK_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onb-workmode"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Work Mode *
                </label>
                <select
                  id="onb-workmode"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {WORK_MODE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onb-shifts"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  Preferred Shifts *
                </label>
                <select
                  id="onb-shifts"
                  value={preferredShifts}
                  onChange={(e) => setPreferredShifts(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {SHIFT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="onb-sal-min"
                    className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                  >
                    Min Salary (ETB) *
                  </label>
                  <input
                    id="onb-sal-min"
                    type="number"
                    min="1"
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    placeholder="15000"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="onb-sal-max"
                    className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                  >
                    Max (optional)
                  </label>
                  <input
                    id="onb-sal-max"
                    type="number"
                    min="1"
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    placeholder="35000"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-bold text-[#142D4E]">
                Languages *
              </span>
              <div className="flex flex-wrap gap-2">
                {languageOptions.map((opt) => {
                  const selected = languages.some(
                    (v) => v.toLowerCase() === opt.value.toLowerCase(),
                  );
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setLanguages((prev) => {
                          const has = prev.some(
                            (v) => v.toLowerCase() === opt.value.toLowerCase(),
                          );
                          return has
                            ? prev.filter(
                                (v) => v.toLowerCase() !== opt.value.toLowerCase(),
                              )
                            : canonicalizeTaxonomyList(
                                [...prev, opt.value],
                                languageTerms,
                              );
                        })
                      }
                      aria-pressed={selected}
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        selected
                          ? "border-[#18A999] bg-[#DDF5F0] text-[#0F6E64]"
                          : "border-[#E7EFF7] bg-white text-slate-600 hover:border-[#18A999]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-sm font-bold text-[#142D4E]">
                Care Priorities *
              </span>
              <div className="flex flex-wrap gap-2">
                {HEALTH_PRIORITY_OPTIONS.map((item) => {
                  const selected = healthPriorities.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        toggleArrayValue(
                          healthPriorities,
                          setHealthPriorities,
                          item,
                        )
                      }
                      aria-pressed={selected}
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        selected
                          ? "border-[#18A999] bg-[#DDF5F0] text-[#0F6E64]"
                          : "border-[#E7EFF7] bg-white text-slate-600 hover:border-[#18A999]"
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18A999] px-5 text-sm font-bold text-white transition hover:bg-[#0F8F82] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save &amp; Continue
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form
            onSubmit={handleStep3Submit}
            className="space-y-4 rounded-2xl border border-[#E7EFF7] bg-white p-5 shadow-sm sm:p-7"
          >
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#18A999]" aria-hidden="true" />
              <h2 className="text-lg font-extrabold text-[#142D4E]">
                3. Upload License for Verification
              </h2>
            </div>
            <p className="text-sm text-slate-500">
              Submit your EFDA or Regional Health Bureau practicing license so hospitals see your Verified badge. You can also skip this and verify later from your dashboard.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="onb-lic-num"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  License Number *
                </label>
                <input
                  id="onb-lic-num"
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="e.g. EFDA-RN-2026-1190"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label
                  htmlFor="onb-lic-exp"
                  className="mb-1.5 block text-sm font-bold text-[#142D4E]"
                >
                  License Expiry Date *
                </label>
                <input
                  id="onb-lic-exp"
                  type="date"
                  value={licenseExpiryDate}
                  onChange={(e) => setLicenseExpiryDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <DocumentDropzone
              label="Practicing License Document"
              required
              file={licenseFile}
              onFileChange={setLicenseFile}
              onError={setError}
            />

            <DocumentDropzone
              label="Degree / Qualification Document (Optional)"
              file={degreeFile}
              onFileChange={setDegreeFile}
              onError={setError}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(nextPath, { replace: true })}
                  className="inline-flex h-11 items-center rounded-xl border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-slate-600 hover:text-[#142D4E]"
                >
                  Skip for now, verify later
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#18A999] px-5 text-sm font-bold text-white transition hover:bg-[#0F8F82] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit for Verification
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
