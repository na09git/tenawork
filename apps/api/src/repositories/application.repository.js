const { query } = require("../config/db");
const ApiError = require("../utils/apiError");

const create = async ({ jobId, professionalId, coverLetter }) => {
  try {
    const result = await query(
      `INSERT INTO applications (job_id, professional_id, cover_letter, status, status_history)
       VALUES (
         $1,
         $2,
         $3,
         'PENDING',
         jsonb_build_array(jsonb_build_object('status', 'PENDING', 'changedAt', NOW()))
       )
       RETURNING *`,
      [jobId, professionalId, coverLetter || null],
    );
    return result.rows[0];
  } catch (err) {
    if (err.code === "23505") {
      throw new ApiError("You have already applied to this job", 409);
    }
    throw err;
  }
};

const findByIdWithJob = async (applicationId) => {
  try {
    const result = await query(
      `SELECT a.*, j.employer_id, j.title AS job_title
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = $1`,
      [applicationId],
    );
    return result.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

const updateStatus = async (applicationId, status) => {
  const result = await query(
    `UPDATE applications
     SET status = $1::varchar,
         status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(
           jsonb_build_object('status', $1::text, 'changedAt', NOW())
         ),
         updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [status, applicationId],
  );
  return result.rows[0] || null;
};

const findByProfessionalId = async (professionalId) => {
  const result = await query(
    `SELECT a.*,
            j.title AS job_title,
            j.location AS job_location,
            j.city AS job_city,
            j.is_active AS job_is_active,
            ep.company_name AS institution_name
     FROM applications a
     JOIN jobs j ON a.job_id = j.id
     LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
     WHERE a.professional_id = $1
     ORDER BY a.applied_at DESC`,
    [professionalId],
  );
  return result.rows;
};

const findByJobId = async (jobId) => {
  try {
    const result = await query(
      `SELECT a.*,
              u.full_name AS applicant_name,
              u.email AS applicant_email,
              ep.profession AS applicant_profession,
              ep.highest_qualification AS applicant_highest_qualification,
              ep.clinical_specialty AS applicant_clinical_specialty,
              ep.years_experience AS applicant_years_experience,
              ep.work_type AS applicant_work_type,
              ep.work_mode AS applicant_work_mode,
              ep.preferred_shifts AS applicant_preferred_shifts,
              ep.location AS applicant_location,
              ep.willing_to_relocate AS applicant_willing_to_relocate,
              ep.salary_min AS applicant_salary_min,
              ep.salary_max AS applicant_salary_max,
              ep.institution_type AS applicant_institution_type,
              ep.languages AS applicant_languages,
              ep.health_priorities AS applicant_health_priorities,
              ep.is_complete AS applicant_is_complete,
              COALESCE(ep.verification_status, 'unverified') AS applicant_verification_status
       FROM applications a
       JOIN users u ON u.id = a.professional_id
       LEFT JOIN employee_profiles ep ON ep.user_id = a.professional_id
       WHERE a.job_id = $1
         AND COALESCE(u.is_suspended, false) = false
       ORDER BY a.applied_at DESC`,
      [jobId],
    );
    return result.rows;
  } catch (err) {
    if (err.code === "22P02") return [];
    throw err;
  }
};

const findApplicantIdsByJobId = async (jobId) => {
  const result = await query(
    `SELECT professional_id
     FROM applications
     WHERE job_id = $1`,
    [jobId],
  );
  return result.rows.map((row) => row.professional_id);
};

const hasCandidateAppliedToEmployer = async (employerId, candidateId) => {
  const result = await query(
    `SELECT 1
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     WHERE j.employer_id = $1
       AND a.professional_id = $2
     LIMIT 1`,
    [employerId, candidateId],
  );
  return result.rows.length > 0;
};

module.exports = {
  create,
  findByIdWithJob,
  updateStatus,
  findByProfessionalId,
  findByJobId,
  findApplicantIdsByJobId,
  hasCandidateAppliedToEmployer,
};
