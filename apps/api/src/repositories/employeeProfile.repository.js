const { query } = require("../config/db");
const {
  normalizeTaxonomyValues,
} = require("../services/taxonomyNormalization.service");
const ApiError = require("../utils/apiError");

const REQUIRED_PROFILE_FIELDS = [
  "profession",
  "highest_qualification",
  "clinical_specialty",
  "years_experience",
  "professional_license",
  "work_type",
  "preferred_shifts",
  "institution_type",
  "work_mode",
  "salary_min",
  "location",
  "languages",
  "health_priorities",
];

// Only required profile fields count toward profileCompletion so optional fields
// (certifications, culture, salary_max, free_text, willing_to_relocate) never lower it.
const PROFILE_COMPLETION_FIELDS = [...REQUIRED_PROFILE_FIELDS];

const isFieldFilled = (value) => {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "number") return !Number.isNaN(value);
  if (typeof value === "string") return value.trim().length > 0;
  return value !== null && value !== undefined;
};

const hasAllRequiredFields = (row) =>
  REQUIRED_PROFILE_FIELDS.every((field) => isFieldFilled(row[field]));

const computeProfileCompletion = (row) => {
  if (!row) return 0;
  const filled = PROFILE_COMPLETION_FIELDS.filter((field) =>
    isFieldFilled(row[field]),
  ).length;
  return Math.round((filled / PROFILE_COMPLETION_FIELDS.length) * 100);
};

const formatProfile = (row) => {
  if (!row) return null;
  return {
    ...row,
    willing_to_relocate: Boolean(row.willing_to_relocate),
    isComplete: Boolean(row.is_complete),
    profileCompletion: computeProfileCompletion(row),
  };
};

const findByUserId = async (userId) => {
  const result = await query(
    `SELECT * FROM employee_profiles WHERE user_id = $1`,
    [userId],
  );
  return formatProfile(result.rows[0] || null);
};

// Missing (undefined) keeps existing value; explicit null, "", or [] clears the field.
const mergeScalar = (incoming, existingValue) => {
  if (incoming === undefined) return existingValue ?? null;
  if (incoming === null) return null;
  if (typeof incoming === "string" && incoming.trim() === "") return null;
  return incoming;
};

const mergeArray = (incoming, existingValue) => {
  if (incoming === undefined) return existingValue ?? [];
  if (incoming === null) return [];
  if (Array.isArray(incoming)) return incoming;
  return existingValue ?? [];
};

const PROFILE_SNAKE_TO_CAMEL = {
  highest_qualification: "highestQualification",
  clinical_specialty: "clinicalSpecialty",
  years_experience: "yearsExperience",
  professional_license: "professionalLicense",
  willing_to_relocate: "willingToRelocate",
  work_type: "workType",
  preferred_shifts: "preferredShifts",
  work_mode: "workMode",
  salary_min: "salaryMin",
  salary_max: "salaryMax",
  institution_type: "institutionType",
  health_priorities: "healthPriorities",
  free_text: "freeText",
  is_complete: "isComplete",
};

// Map PostgreSQL-style snake_case keys to camelCase while preserving explicit null/""/[]/0/false.
const normalizeProfilePayload = (raw = {}) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const normalized = { ...raw };
  for (const [snakeKey, camelKey] of Object.entries(PROFILE_SNAKE_TO_CAMEL)) {
    if (
      normalized[camelKey] === undefined &&
      normalized[snakeKey] !== undefined
    ) {
      normalized[camelKey] = normalized[snakeKey];
    }
  }
  return normalized;
};

const upsertByUserId = async (userId, rawProfileData = {}) => {
  const profileData = normalizeProfilePayload(rawProfileData);
  const existingRes = await query(
    `SELECT * FROM employee_profiles WHERE user_id = $1`,
    [userId],
  );
  const existing = existingRes.rows[0] || {};
  const requestedComplete = profileData.isComplete === true;

  const profession = mergeScalar(profileData.profession, existing.profession);
  const highestQualification = mergeScalar(
    profileData.highestQualification,
    existing.highest_qualification,
  );
  let clinicalSpecialty = mergeScalar(
    profileData.clinicalSpecialty,
    existing.clinical_specialty,
  );
  const yearsExperience = mergeScalar(
    profileData.yearsExperience,
    existing.years_experience,
  );
  let professionalLicense = mergeScalar(
    profileData.professionalLicense,
    existing.professional_license,
  );
  const certifications = mergeArray(
    profileData.certifications,
    existing.certifications,
  );
  const location = mergeScalar(profileData.location, existing.location);
  const willingToRelocate =
    typeof profileData.willingToRelocate === "boolean"
      ? profileData.willingToRelocate
      : Boolean(existing.willing_to_relocate);
  const workType = mergeScalar(profileData.workType, existing.work_type);
  const preferredShifts = mergeScalar(
    profileData.preferredShifts,
    existing.preferred_shifts,
  );
  const workMode = mergeScalar(profileData.workMode, existing.work_mode);
  const salaryMin = mergeScalar(profileData.salaryMin, existing.salary_min);
  const salaryMax = mergeScalar(profileData.salaryMax, existing.salary_max);
  const institutionType = mergeScalar(
    profileData.institutionType,
    existing.institution_type,
  );
  let languages = mergeArray(profileData.languages, existing.languages);
  const normalizedTax = await normalizeTaxonomyValues({
    specialty: clinicalSpecialty,
    licenseType: professionalLicense,
    languages,
  });
  clinicalSpecialty = normalizedTax.specialty;
  professionalLicense = normalizedTax.licenseType;
  languages = normalizedTax.languages;
  const culture = mergeScalar(profileData.culture, existing.culture);
  const healthPriorities = mergeArray(
    profileData.healthPriorities,
    existing.health_priorities,
  );
  const freeText = mergeScalar(profileData.freeText, existing.free_text);

  if (
    salaryMin !== null &&
    salaryMin !== undefined &&
    salaryMax !== null &&
    salaryMax !== undefined &&
    Number(salaryMax) < Number(salaryMin)
  ) {
    throw new ApiError("Maximum salary cannot be below minimum salary", 400);
  }

  const mergedCandidate = {
    profession,
    highest_qualification: highestQualification,
    clinical_specialty: clinicalSpecialty,
    years_experience: yearsExperience,
    professional_license: professionalLicense,
    work_type: workType,
    preferred_shifts: preferredShifts,
    institution_type: institutionType,
    work_mode: workMode,
    salary_min: salaryMin,
    location,
    languages,
    health_priorities: healthPriorities,
  };

  // Incomplete profiles stay incomplete until final submission; completed profiles stay complete
  // on valid partial edits, but flip to incomplete if any required field becomes empty.
  const nextIsComplete =
    (requestedComplete || Boolean(existing.is_complete)) &&
    hasAllRequiredFields(mergedCandidate);

  const result = await query(
    `INSERT INTO employee_profiles (
       user_id,
       profession,
       highest_qualification,
       clinical_specialty,
       years_experience,
       professional_license,
       certifications,
       location,
       willing_to_relocate,
       work_type,
       preferred_shifts,
       work_mode,
       salary_min,
       salary_max,
       institution_type,
       languages,
       culture,
       health_priorities,
       free_text,
       is_complete
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
     ON CONFLICT (user_id) DO UPDATE SET
       profession = EXCLUDED.profession,
       highest_qualification = EXCLUDED.highest_qualification,
       clinical_specialty = EXCLUDED.clinical_specialty,
       years_experience = EXCLUDED.years_experience,
       professional_license = EXCLUDED.professional_license,
       certifications = EXCLUDED.certifications,
       location = EXCLUDED.location,
       willing_to_relocate = EXCLUDED.willing_to_relocate,
       work_type = EXCLUDED.work_type,
       preferred_shifts = EXCLUDED.preferred_shifts,
       work_mode = EXCLUDED.work_mode,
       salary_min = EXCLUDED.salary_min,
       salary_max = EXCLUDED.salary_max,
       institution_type = EXCLUDED.institution_type,
       languages = EXCLUDED.languages,
       culture = EXCLUDED.culture,
       health_priorities = EXCLUDED.health_priorities,
       free_text = EXCLUDED.free_text,
       is_complete = EXCLUDED.is_complete,
       updated_at = NOW()
     RETURNING *`,
    [
      userId,
      profession,
      highestQualification,
      clinicalSpecialty,
      yearsExperience,
      professionalLicense,
      certifications,
      location,
      willingToRelocate,
      workType,
      preferredShifts,
      workMode,
      salaryMin,
      salaryMax,
      institutionType,
      languages,
      culture,
      healthPriorities,
      freeText,
      nextIsComplete,
    ],
  );

  return formatProfile(result.rows[0]);
};

const findAllWithUsers = async () => {
  const result = await query(
    `SELECT p.*, u.email, u.full_name
     FROM employee_profiles p
     JOIN users u ON p.user_id = u.id
     WHERE p.is_complete = true
       AND COALESCE(u.is_suspended, false) = false`,
  );
  return result.rows;
};

const findCompleteCandidateById = async (candidateUserId) => {
  try {
    const result = await query(
      `SELECT p.user_id,
              p.profession,
              p.highest_qualification,
              p.clinical_specialty,
              p.years_experience,
              p.certifications,
              p.location,
              p.willing_to_relocate,
              p.work_type,
              p.preferred_shifts,
              p.work_mode,
              p.institution_type,
              p.salary_min,
              p.salary_max,
              p.languages,
              p.culture,
              p.health_priorities,
              p.free_text,
              p.is_complete,
              COALESCE(p.verification_status, 'unverified') AS verification_status,
              (p.professional_license IS NOT NULL AND TRIM(p.professional_license) <> '') AS has_license,
              u.role AS user_role,
              u.full_name,
              u.email
       FROM employee_profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.user_id = $1
         AND u.role = 'EMPLOYEE'
         AND p.is_complete = true
         AND COALESCE(u.is_suspended, false) = false`,
      [candidateUserId],
    );
    return result.rows[0] || null;
  } catch (err) {
    // Invalid UUID syntax maps cleanly to null -> 404
    if (err.code === "22P02") return null;
    throw err;
  }
};

module.exports = {
  findByUserId,
  upsertByUserId,
  findAllWithUsers,
  findCompleteCandidateById,
  computeProfileCompletion,
  normalizeProfilePayload,
};
