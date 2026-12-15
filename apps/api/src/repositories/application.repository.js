const { query } = require("../config/db");
const ApiError = require("../utils/apiError");

const create = async ({ jobId, professionalId, coverLetter }) => {
  try {
    const result = await query(
      `INSERT INTO applications (job_id, professional_id, cover_letter, status)
       VALUES ($1, $2, $3, 'PENDING')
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
  const result = await query(
    `SELECT a.*,
            u.full_name AS applicant_name,
            u.email AS applicant_email,
            ep.work_type AS applicant_work_type,
            ep.location AS applicant_location,
            ep.institution_type AS applicant_institution_type,
            ep.health_priorities AS applicant_health_priorities,
            COALESCE(ep.verification_status, 'unverified') AS applicant_verification_status
     FROM applications a
     JOIN users u ON u.id = a.professional_id
     LEFT JOIN employee_profiles ep ON ep.user_id = a.professional_id
     WHERE a.job_id = $1
     ORDER BY a.applied_at DESC`,
    [jobId],
  );
  return result.rows;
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
  findByProfessionalId,
  findByJobId,
  findApplicantIdsByJobId,
  hasCandidateAppliedToEmployer,
};
