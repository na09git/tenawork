const { query } = require("../config/db");

const findByUserId = async (userId) => {
  const result = await query(
    `SELECT * FROM employee_profiles WHERE user_id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const upsertByUserId = async (userId, profileData) => {
  const {
    location,
    workType,
    salaryMin,
    salaryMax,
    institutionType,
    languages,
    culture,
    healthPriorities,
    freeText,
  } = profileData;

  const result = await query(
    `INSERT INTO employee_profiles (
       user_id,
       location,
       work_type,
       salary_min,
       salary_max,
       institution_type,
       languages,
       culture,
       health_priorities,
       free_text
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (user_id) DO UPDATE SET
       location = EXCLUDED.location,
       work_type = EXCLUDED.work_type,
       salary_min = EXCLUDED.salary_min,
       salary_max = EXCLUDED.salary_max,
       institution_type = EXCLUDED.institution_type,
       languages = EXCLUDED.languages,
       culture = EXCLUDED.culture,
       health_priorities = EXCLUDED.health_priorities,
       free_text = EXCLUDED.free_text,
       updated_at = NOW()
     RETURNING *`,
    [
      userId,
      location ?? null,
      workType ?? null,
      salaryMin ?? null,
      salaryMax ?? null,
      institutionType ?? null,
      languages ?? null,
      culture ?? null,
      healthPriorities ?? null,
      freeText ?? null,
    ],
  );

  return result.rows[0];
};

const findAllWithUsers = async () => {
  const result = await query(
    `SELECT p.*, u.email
     FROM employee_profiles p
     JOIN users u ON p.user_id = u.id`,
  );
  return result.rows;
};

module.exports = {
  findByUserId,
  upsertByUserId,
  findAllWithUsers,
};
