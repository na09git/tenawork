const { query } = require("../config/db");

const getLandingStats = async () => {
  const result = await query(`
    SELECT
      (SELECT COUNT(*)::int FROM users WHERE role = 'EMPLOYER') AS verified_hospitals,
      (SELECT COUNT(*)::int FROM users WHERE role = 'EMPLOYEE') AS healthcare_professionals,
      (SELECT COUNT(*)::int FROM applications WHERE status = 'HIRED') AS clinical_placements,
      (SELECT COUNT(*)::int FROM jobs WHERE is_active = true) AS active_jobs
  `);

  const row = result.rows[0];

  return {
    verifiedHospitals: row.verified_hospitals,
    healthcareProfessionals: row.healthcare_professionals,
    clinicalPlacements: row.clinical_placements,
    activeJobs: row.active_jobs,
  };
};

module.exports = {
  getLandingStats,
};
