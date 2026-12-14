const { query } = require("../config/db");
const SAVED_JOB_SELECT = `
  SELECT j.id,
         sj.id AS "savedId",
         sj.created_at AS "savedAt",
         j.title,
         j.created_at,
         ep.company_name,
         j.city,
         j.location,
         j.work_type,
         j.work_mode,
         j.institution_type,
         j.salary_min,
         j.salary_max,
         j.is_active
  FROM saved_jobs sj
  JOIN jobs j ON j.id = sj.job_id
  LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
`;

const findByProfessionalId = async (professionalId) => {
  const result = await query(
    `${SAVED_JOB_SELECT}
     WHERE sj.professional_id = $1
     ORDER BY sj.created_at DESC`,
    [professionalId],
  );
  return result.rows;
};

const save = async (professionalId, jobId) => {
  const insertRes = await query(
    `INSERT INTO saved_jobs (professional_id, job_id)
     VALUES ($1, $2)
     ON CONFLICT (professional_id, job_id) DO NOTHING
     RETURNING id`,
    [professionalId, jobId],
  );

  const created = insertRes.rows.length > 0;
  const rowRes = await query(
    `${SAVED_JOB_SELECT}
     WHERE sj.professional_id = $1 AND sj.job_id = $2`,
    [professionalId, jobId],
  );

  return {
    created,
    savedJob: rowRes.rows[0] || null,
  };
};

const remove = async (professionalId, jobId) => {
  const result = await query(
    `DELETE FROM saved_jobs
     WHERE professional_id = $1 AND job_id = $2
     RETURNING id`,
    [professionalId, jobId],
  );
  return result.rowCount > 0;
};

module.exports = {
  findByProfessionalId,
  save,
  remove,
};
