import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkle } from "lucide-react";
import ErrorBanner from "@/components/shared/ErrorBanner";
import LoadingSkeleton from "@/components/shared/LoadingSkeleton";
import { getErrorMessage } from "@/services/apiClient";
import { updateEmployeeProfile } from "@/services/employeeService";
import { getAvailableCities } from "@/services/jobService";
import { useAuthStore } from "@/store/useAuthStore";
import { useProfileStore } from "@/store/useProfileStore";
import { useWizardStore } from "@/store/useWizardStore";
import useEmployeeProfile from "../hooks/useEmployeeProfile";
import StepCompensation, {
  validateCompensation,
} from "../components/wizard/StepCompensation";
import StepLocationLangs, {
  validateLocationLangs,
} from "../components/wizard/StepLocationLangs";
import StepPriorities from "../components/wizard/StepPriorities";
import StepQualifications from "../components/wizard/StepQualifications";
import StepWorkPrefs from "../components/wizard/StepWorkPrefs";
import WizardStepper from "../components/wizard/WizardStepper";
import {
  DEFAULT_CITY_OPTIONS,
  WIZARD_STEPS,
} from "../constants/preferenceOptions";

const FIELD_TO_STEP = {
  profession: 1,
  highestQualification: 1,
  clinicalSpecialty: 1,
  yearsExperience: 1,
  professionalLicense: 1,
  certifications: 1,
  workType: 2,
  preferredShifts: 2,
  institutionType: 2,
  workMode: 2,
  culture: 2,
  salaryMin: 3,
  salaryMax: 3,
  location: 3,
  willingToRelocate: 3,
  languages: 3,
  healthPriorities: 4,
  freeText: 4,
};

export function resolveStepFromError(err) {
  const fieldErrors = err?.response?.data?.errors;
  if (Array.isArray(fieldErrors)) {
    for (const item of fieldErrors) {
      if (item?.field && FIELD_TO_STEP[item.field]) {
        return { step: FIELD_TO_STEP[item.field], field: item.field };
      }
    }
  }

  const msg = getErrorMessage(err).toLowerCase();
  if (
    msg.includes("profession") ||
    msg.includes("qualification") ||
    msg.includes("specialty") ||
    msg.includes("experience") ||
    msg.includes("license") ||
    msg.includes("certification")
  ) {
    return { step: 1, field: null };
  }
  if (
    msg.includes("employment") ||
    msg.includes("shift") ||
    msg.includes("institution") ||
    msg.includes("work mode")
  ) {
    return { step: 2, field: null };
  }
  if (
    msg.includes("salary") ||
    msg.includes("location") ||
    msg.includes("language") ||
    msg.includes("relocate")
  ) {
    return {
      step: 3,
      field: msg.includes("maximum salary") ? "salaryMax" : null,
    };
  }
  if (msg.includes("priority") || msg.includes("priorities") || msg.includes("bio")) {
    return { step: 4, field: null };
  }
  return { step: null, field: null };
}

export default function PreferenceWizardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);

  const step = useWizardStore((s) => s.step);
  const values = useWizardStore((s) => s.values);
  const hydratedUserId = useWizardStore((s) => s.hydratedUserId);
  const setStep = useWizardStore((s) => s.setStep);
  const hydrateFromProfile = useWizardStore((s) => s.hydrateFromProfile);
  const setMeta = useWizardStore((s) => s.setMeta);

  const {
    profile: sharedProfile,
    notFound: profileNotFound,
    loading: profileLoading,
    error: profileLoadError,
    retry: retryProfileLoad,
  } = useEmployeeProfile();

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [step3Errors, setStep3Errors] = useState({});
  const [cities, setCities] = useState(DEFAULT_CITY_OPTIONS);
  const submittingRef = useRef(false);

  const userKey = user?.id ?? "current";
  const loading = hydratedUserId !== userKey && profileLoading;
  const loadError = hydratedUserId !== userKey ? profileLoadError : null;

  useEffect(() => {
    let active = true;
    getAvailableCities()
      .then((list) => {
        if (active && Array.isArray(list) && list.length > 0) {
          setCities(list);
        }
      })
      .catch(() => {
        // Fallback to DEFAULT_CITY_OPTIONS
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (hydratedUserId === userKey) return;
    if (profileLoading || profileLoadError) return;
    if (sharedProfile) {
      hydrateFromProfile(sharedProfile, userKey, false);
    } else if (profileNotFound) {
      hydrateFromProfile(null, userKey, true);
    }
  }, [
    userKey,
    hydratedUserId,
    profileLoading,
    profileLoadError,
    sharedProfile,
    profileNotFound,
    hydrateFromProfile,
  ]);

  const clearStep3Error = useCallback((field) => {
    setStep3Errors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  const handleSubmissionError = useCallback(
    (err) => {
      const message =
        getErrorMessage(err) || "Could not save your preferences.";
      setSaveError(message);
      const { step: rejectedStep, field } = resolveStepFromError(err);
      if (rejectedStep) {
        setStep(rejectedStep);
        if (rejectedStep === 3 && field) {
          setStep3Errors((prev) => ({ ...prev, [field]: message }));
        }
      }
    },
    [setStep],
  );

  const handleSaveAndExit = useCallback(async () => {
    if (submittingRef.current) return;

    if (step === 3) {
      const salErrors = {};
      if (String(values.salaryMin ?? "").trim() !== "") {
        const minErr = validateCompensation(values).salaryMin;
        if (minErr) salErrors.salaryMin = minErr;
      }
      if (String(values.salaryMax ?? "").trim() !== "") {
        const maxErr = validateCompensation(values).salaryMax;
        if (maxErr) salErrors.salaryMax = maxErr;
      }
      if (Object.keys(salErrors).length > 0) {
        setStep3Errors((prev) => ({ ...prev, ...salErrors }));
        return;
      }
    }

    submittingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      // Send fields from visited steps up to `step`; omit later steps so saved values stay unchanged.
      const payload = {
        ...(values.profession ? { profession: values.profession } : {}),
        ...(values.highestQualification
          ? { highestQualification: values.highestQualification }
          : {}),
        ...(values.clinicalSpecialty
          ? { clinicalSpecialty: values.clinicalSpecialty }
          : {}),
        ...(values.yearsExperience !== ""
          ? { yearsExperience: Number(values.yearsExperience) }
          : {}),
        ...(values.professionalLicense
          ? { professionalLicense: values.professionalLicense }
          : {}),
        certifications: Array.isArray(values.certifications)
          ? values.certifications
          : [],
        ...(step >= 2
          ? {
              ...(values.workType ? { workType: values.workType } : {}),
              ...(values.preferredShifts
                ? { preferredShifts: values.preferredShifts }
                : {}),
              ...(values.institutionType
                ? { institutionType: values.institutionType }
                : {}),
              ...(values.workMode ? { workMode: values.workMode } : {}),
              culture: values.culture ? values.culture : null,
            }
          : {}),
        ...(step >= 3
          ? {
              ...(String(values.salaryMin ?? "").trim() !== ""
                ? { salaryMin: Number(values.salaryMin) }
                : {}),
              salaryMax:
                String(values.salaryMax ?? "").trim() !== ""
                  ? Number(values.salaryMax)
                  : null,
              ...(values.location ? { location: values.location } : {}),
              willingToRelocate: Boolean(values.willingToRelocate),
              ...(Array.isArray(values.languages) &&
              values.languages.length > 0
                ? { languages: values.languages }
                : {}),
            }
          : {}),
        ...(step >= 4
          ? {
              ...(Array.isArray(values.healthPriorities) &&
              values.healthPriorities.length > 0
                ? { healthPriorities: values.healthPriorities }
                : {}),
              freeText: String(values.freeText ?? ""),
            }
          : {}),
        isComplete: false,
      };

      const saved = await updateEmployeeProfile(payload);
      if (saved) {
        useProfileStore.getState().setProfileData(saved, userKey);
      }
      setMeta({
        profileCompletion: saved?.profileCompletion,
        isComplete: saved?.isComplete,
      });
      updateUser({
        profileCompletion: saved?.profileCompletion,
        clinical_specialty: saved?.clinical_specialty,
      });
      navigate("/pro/dashboard");
    } catch (err) {
      handleSubmissionError(err);
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }, [step, values, userKey, navigate, setMeta, updateUser, handleSubmissionError]);

  const handleFinalSubmit = useCallback(async () => {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      const payload = {
        profession: values.profession,
        highestQualification: values.highestQualification,
        clinicalSpecialty: values.clinicalSpecialty,
        yearsExperience:
          values.yearsExperience !== "" ? Number(values.yearsExperience) : "",
        professionalLicense: values.professionalLicense,
        certifications: Array.isArray(values.certifications)
          ? values.certifications
          : [],
        workType: values.workType,
        preferredShifts: values.preferredShifts,
        institutionType: values.institutionType,
        workMode: values.workMode,
        culture: values.culture ? values.culture : null,
        salaryMin:
          String(values.salaryMin ?? "").trim() !== ""
            ? Number(values.salaryMin)
            : "",
        salaryMax:
          String(values.salaryMax ?? "").trim() !== ""
            ? Number(values.salaryMax)
            : null,
        location: values.location,
        willingToRelocate: Boolean(values.willingToRelocate),
        languages: Array.isArray(values.languages) ? values.languages : [],
        healthPriorities: Array.isArray(values.healthPriorities)
          ? values.healthPriorities
          : [],
        freeText: String(values.freeText ?? ""),
        isComplete: true,
      };

      const saved = await updateEmployeeProfile(payload);
      if (saved) {
        useProfileStore.getState().setProfileData(saved, userKey);
      }
      setMeta({
        profileCompletion: saved?.profileCompletion,
        isComplete: saved?.isComplete,
      });
      updateUser({
        profileCompletion: saved?.profileCompletion,
        clinical_specialty: saved?.clinical_specialty,
      });
      navigate("/pro/dashboard");
    } catch (err) {
      handleSubmissionError(err);
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }, [values, userKey, navigate, setMeta, updateUser, handleSubmissionError]);

  const handleStep3Continue = (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    const nextErrors = {
      ...validateCompensation(values),
      ...validateLocationLangs(values),
    };
    setStep3Errors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSaveError(null);
    setStep(4);
  };

  const currentStepMeta =
    WIZARD_STEPS.find((s) => s.id === step) || WIZARD_STEPS[0];

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton count={2} />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <ErrorBanner
          message={loadError}
          onRetry={retryProfileLoad}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
          Professional profile
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-[#142D4E] sm:text-3xl">
          Set your job preferences
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          You can change these preferences as your career goals evolve.
        </p>
      </header>

      <WizardStepper
        currentStep={step}
        onStepSelect={(targetStep) => {
          setSaveError(null);
          setStep(targetStep);
        }}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          {step === 1 ? (
            <StepQualifications
              onNext={() => {
                setSaveError(null);
                setStep(2);
              }}
              onSaveAndExit={handleSaveAndExit}
              isSaving={saving}
              saveError={saveError}
            />
          ) : step === 2 ? (
            <StepWorkPrefs
              onBack={() => {
                setSaveError(null);
                setStep(1);
              }}
              onNext={() => {
                setSaveError(null);
                setStep(3);
              }}
              onSaveAndExit={handleSaveAndExit}
              isSaving={saving}
              saveError={saveError}
            />
          ) : step === 3 ? (
            <form
              onSubmit={handleStep3Continue}
              noValidate
              className="rounded-xl border border-[#E7EFF7] bg-white p-5 sm:p-6"
            >
              <h2 className="text-xl font-extrabold text-[#142D4E]">
                Pay, location &amp; languages
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Set your salary expectations and practical preferences.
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
                <StepCompensation
                  errors={step3Errors}
                  onClearError={clearStep3Error}
                  disabled={saving}
                />
                <StepLocationLangs
                  cities={cities}
                  errors={step3Errors}
                  onClearError={clearStep3Error}
                  disabled={saving}
                />
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setSaveError(null);
                      setStep(2);
                    }}
                    className="h-11 rounded-lg border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] disabled:opacity-60"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveAndExit}
                    className="h-11 rounded-lg border border-[#E7EFF7] bg-white px-4 text-sm font-bold text-[#142D4E] transition hover:border-[#18A999] disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Save & exit"}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 rounded-lg bg-[#142D4E] px-5 text-sm font-bold text-white transition hover:bg-[#0F766E] disabled:opacity-60"
                >
                  Continue
                </button>
              </div>
            </form>
          ) : (
            <StepPriorities
              onBack={() => {
                setSaveError(null);
                setStep(3);
              }}
              onSaveAndExit={handleSaveAndExit}
              onSubmit={handleFinalSubmit}
              isSaving={saving}
              saveError={saveError}
            />
          )}
        </div>

        <aside className="rounded-xl border border-[#DCE6F1] bg-[#EDF4FA] p-5">
          <Sparkle className="h-5 w-5 text-[#0F766E]" />
          <h2 className="mt-3 text-sm font-bold text-[#142D4E]">
            How this improves matching
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {currentStepMeta.tip}
          </p>
        </aside>
      </div>
    </div>
  );
}
