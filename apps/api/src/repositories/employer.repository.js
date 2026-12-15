const { query } = require("../config/db");

const findByUserId = async (userId) => {
  const result = await query(
    `SELECT * FROM employer_profiles WHERE user_id = $1`,
    [userId],
  );
  return result.rows[0] || null;
};

const upsertByUserId = async (userId, profileData = {}) => {
  const rawCompanyName =
    profileData.company_name !== undefined
      ? profileData.company_name
      : profileData.companyName;
  const rawLocation = profileData.location;
  const rawInstitutionType =
    profileData.institution_type !== undefined
      ? profileData.institution_type
      : profileData.institutionType;

  const companyName =
    typeof rawCompanyName === "string" ? rawCompanyName.trim() : rawCompanyName;
  const location =
    typeof rawLocation === "string" ? rawLocation.trim() : rawLocation;
  const institutionType =
    typeof rawInstitutionType === "string"
      ? rawInstitutionType.trim()
      : rawInstitutionType;

  const result = await query(
    `INSERT INTO employer_profiles (
       user_id,
       company_name,
       location,
       institution_type
     )
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       company_name = EXCLUDED.company_name,
       location = EXCLUDED.location,
       institution_type = EXCLUDED.institution_type,
       updated_at = NOW()
     RETURNING *`,
    [userId, companyName ?? null, location ?? null, institutionType ?? null],
  );

  return result.rows[0];
};

module.exports = {
  findByUserId,
  upsertByUserId,
};
