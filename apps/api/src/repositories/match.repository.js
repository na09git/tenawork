const { query } = require("../config/db");

const findNonDismissedActiveJobs = async (userId) => {
  const result = await query(
    `SELECT j.*, ep.company_name
     FROM jobs j
     LEFT JOIN users u ON u.id = j.employer_id
     LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
     WHERE j.is_active = true
       AND COALESCE(u.is_suspended, false) = false
       AND NOT EXISTS (
         SELECT 1
         FROM dismissed_matches dm
         WHERE dm.user_id = $1
           AND dm.job_id = j.id
       )
     ORDER BY j.created_at DESC`,
    [userId],
  );
  return result.rows;
};

const dismiss = async (userId, jobId) => {
  await query(
    `INSERT INTO dismissed_matches (user_id, job_id)
     VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [userId, jobId],
  );
};

const restore = async (userId, jobId) => {
  await query(
    `DELETE FROM dismissed_matches
     WHERE user_id = $1 AND job_id = $2`,
    [userId, jobId],
  );
};

module.exports = {
  findNonDismissedActiveJobs,
  dismiss,
  restore,
};
