export const WIZARD_STEPS = [
  {
    id: 1,
    key: "qualifications",
    label: "Qualifications",
    tip: "We use credentials and experience to compare your profile with role requirements.",
  },
  {
    id: 2,
    key: "work",
    label: "Work & institutions",
    tip: "These preferences help distinguish roles with similar clinical requirements.",
  },
  {
    id: 3,
    key: "compensationLocation",
    label: "Pay, location & languages",
    tip: "Salary is compared with the published range; no private pay history is required.",
  },
  {
    id: 4,
    key: "priorities",
    label: "Care priorities & bio",
    tip: "Care priorities describe clinical interests and work values. Do not enter personal health information.",
  },
];

// Step 1 options (new profile fields)
export const PROFESSION_OPTIONS = [
  "Registered nurse",
  "Physician / Medical Officer",
  "Midwife",
  "Pharmacist",
  "Lab Technician",
  "Surgical Technician",
  "Clinical Officer",
  "Other",
];

export const QUALIFICATION_OPTIONS = [
  "Diploma",
  "BSc Nursing",
  "BPharm / BSc",
  "MD / MBBS",
  "MSc / Specialty",
  "PhD / Fellowship",
];

export const CLINICAL_SPECIALTY_OPTIONS = [
  "Adult intensive care",
  "Primary care",
  "Pediatrics",
  "Maternal health",
  "Surgery",
  "Emergency medicine",
  "Cardiology",
  "Infectious diseases",
  "Laboratory & diagnostics",
  "Pharmacy",
];

export const YEARS_EXPERIENCE_OPTIONS = Array.from({ length: 21 }, (_, i) => ({
  value: String(i),
  label: i === 20 ? "20+ years" : i === 0 ? "0 (Less than 1 year)" : `${i}`,
}));

export const LICENSE_OPTIONS = [
  "Ethiopia RN license · Current",
  "Ethiopia Medical license · Current",
  "Ethiopia Midwifery license · Current",
  "Ethiopia Pharmacy license · Current",
  "Ethiopia Allied Health license · Current",
  "Pending renewal",
  "In progress",
];

export const CERTIFICATION_OPTIONS = [
  "ACLS",
  "BLS",
  "PALS",
  "ATLS",
  "NICU",
  "Infection Prevention",
];

// Step 2 options (aligned with backend seed.sql & scorer.py)
export const WORK_TYPE_OPTIONS = [
  { value: "Full-time", label: "Full-time" },
  { value: "Part-time", label: "Part-time" },
  { value: "Contract", label: "Contract" },
];

export const SHIFT_OPTIONS = [
  "Day shifts",
  "Night shifts",
  "Rotating shifts",
  "Flexible",
];

export const INSTITUTION_TYPE_OPTIONS = [
  "Hospital",
  "Public Hospital",
  "Clinic",
  "Health Center",
];

export const WORK_MODE_OPTIONS = ["On-site", "Hybrid", "Remote"];

export const CULTURE_OPTIONS = [
  "Collaborative",
  "Supportive",
  "Innovative",
  "Flexible",
  "Fast-paced",
];

// Step 3 options (aligned with backend seed.sql & scorer.py)
export const DEFAULT_CITY_OPTIONS = [
  "Addis Ababa",
  "Dire Dawa",
  "Hawassa",
  "Bahir Dar",
  "Mekelle",
];

export const LANGUAGE_OPTIONS = [
  "Amharic",
  "English",
  "Oromo",
  "Tigrinya",
  "Somali",
];

// Step 4 options (aligned with backend seed.sql & scorer.py)
export const HEALTH_PRIORITY_OPTIONS = [
  "Primary Care",
  "Critical Care",
  "Mental Health",
  "Maternal Health",
  "Infectious Diseases",
  "Surgery",
  "Pediatrics",
  "Specialty Care",
];
