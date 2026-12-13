import { create } from "zustand";

export const INITIAL_WIZARD_VALUES = {
  profession: "",
  highestQualification: "",
  clinicalSpecialty: "",
  yearsExperience: "",
  professionalLicense: "",
  certifications: [],
  workType: "",
  preferredShifts: "",
  institutionType: "",
  workMode: "",
  culture: "",
  salaryMin: "",
  salaryMax: "",
  location: "",
  willingToRelocate: false,
  languages: [],
  healthPriorities: [],
  freeText: "",
};

function mapProfileToValues(profile) {
  if (!profile) return { ...INITIAL_WIZARD_VALUES };
  return {
    profession: profile.profession ?? "",
    highestQualification: profile.highest_qualification ?? "",
    clinicalSpecialty: profile.clinical_specialty ?? "",
    yearsExperience:
      profile.years_experience !== null &&
      profile.years_experience !== undefined
        ? String(Number(profile.years_experience))
        : "",
    professionalLicense: profile.professional_license ?? "",
    certifications: Array.isArray(profile.certifications)
      ? profile.certifications
      : [],
    workType: profile.work_type ?? "",
    preferredShifts: profile.preferred_shifts ?? "",
    institutionType: profile.institution_type ?? "",
    workMode: profile.work_mode ?? "",
    culture: profile.culture ?? "",
    salaryMin:
      profile.salary_min !== null && profile.salary_min !== undefined
        ? String(profile.salary_min)
        : "",
    salaryMax:
      profile.salary_max !== null && profile.salary_max !== undefined
        ? String(profile.salary_max)
        : "",
    location: profile.location ?? "",
    willingToRelocate: Boolean(profile.willing_to_relocate),
    languages: Array.isArray(profile.languages) ? profile.languages : [],
    healthPriorities: Array.isArray(profile.health_priorities)
      ? profile.health_priorities
      : [],
    freeText: profile.free_text ?? "",
  };
}

export const useWizardStore = create((set, get) => ({
  step: 1,
  values: { ...INITIAL_WIZARD_VALUES },
  hydratedUserId: null,
  profileCompletion: null,
  isComplete: false,

  setStep: (step) => set({ step: Math.min(4, Math.max(1, step)) }),

  updateFields: (partial) =>
    set((state) => ({
      values: { ...state.values, ...partial },
    })),

  hydrateFromProfile: (profile, userId, force = false) => {
    if (!force && get().hydratedUserId === userId) return;
    set({
      values: mapProfileToValues(profile),
      hydratedUserId: userId ?? "current",
      profileCompletion: profile?.profileCompletion ?? null,
      isComplete: Boolean(profile?.isComplete ?? profile?.is_complete),
    });
  },

  setMeta: ({ profileCompletion, isComplete }) =>
    set((state) => ({
      profileCompletion:
        profileCompletion !== undefined
          ? profileCompletion
          : state.profileCompletion,
      isComplete:
        isComplete !== undefined ? isComplete : state.isComplete,
    })),

  reset: () =>
    set({
      step: 1,
      values: { ...INITIAL_WIZARD_VALUES },
      hydratedUserId: null,
      profileCompletion: null,
      isComplete: false,
    }),
}));
