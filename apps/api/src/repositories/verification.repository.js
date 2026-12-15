const { query } = require("../config/db");

const getMyVerification = async (userId, role) => {
  if (role === "EMPLOYEE") {
    const res = await query(
      `SELECT u.id AS user_id,
              u.email,
              u.full_name,
              u.role,
              u.is_email_verified,
              ep.id AS profile_id,
              COALESCE(ep.verification_status, 'unverified') AS verification_status,
              ep.license_number,
              ep.license_expiry_date,
              ep.license_document_url,
              ep.degree_document_url,
              ep.verification_notes,
              ep.verified_at,
              ep.updated_at
       FROM users u
       LEFT JOIN employee_profiles ep ON ep.user_id = u.id
       WHERE u.id = $1`,
      [userId],
    );
    return res.rows[0] || null;
  }

  if (role === "EMPLOYER") {
    const res = await query(
      `SELECT u.id AS user_id,
              u.email,
              u.full_name,
              u.role,
              u.is_email_verified,
              emp.id AS profile_id,
              emp.company_name,
              COALESCE(emp.verification_status, 'unverified') AS verification_status,
              emp.facility_license_number,
              emp.tin_number,
              emp.license_document_url,
              emp.verification_notes,
              emp.verified_at,
              emp.updated_at
       FROM users u
       LEFT JOIN employer_profiles emp ON emp.user_id = u.id
       WHERE u.id = $1`,
      [userId],
    );
    return res.rows[0] || null;
  }

  const res = await query(
    `SELECT id AS user_id,
            email,
            full_name,
            role,
            is_email_verified
     FROM users
     WHERE id = $1`,
    [userId],
  );
  if (!res.rows[0]) return null;
  return {
    ...res.rows[0],
    verification_status: "verified",
  };
};

const submitEmployeeVerification = async (
  userId,
  { licenseNumber, licenseExpiryDate, licenseDocumentUrl, degreeDocumentUrl },
) => {
  const result = await query(
    `INSERT INTO employee_profiles (
       user_id,
       license_number,
       license_expiry_date,
       license_document_url,
       degree_document_url,
       professional_license,
       verification_status,
       verification_notes,
       verified_at
     )
     VALUES ($1, $2, $3, $4, $5, $2, 'pending', NULL, NULL)
     ON CONFLICT (user_id) DO UPDATE SET
       license_number = EXCLUDED.license_number,
       license_expiry_date = EXCLUDED.license_expiry_date,
       license_document_url = COALESCE(EXCLUDED.license_document_url, employee_profiles.license_document_url),
       degree_document_url = COALESCE(EXCLUDED.degree_document_url, employee_profiles.degree_document_url),
       professional_license = COALESCE(NULLIF(TRIM(employee_profiles.professional_license), ''), EXCLUDED.license_number),
       verification_status = 'pending',
       verification_notes = NULL,
       verified_at = NULL,
       updated_at = NOW()
     RETURNING *`,
    [
      userId,
      licenseNumber,
      licenseExpiryDate || null,
      licenseDocumentUrl || null,
      degreeDocumentUrl || null,
    ],
  );

  return result.rows[0];
};

const submitEmployerVerification = async (
  userId,
  { facilityLicenseNumber, tinNumber, licenseDocumentUrl },
) => {
  const result = await query(
    `INSERT INTO employer_profiles (
       user_id,
       facility_license_number,
       tin_number,
       license_document_url,
       verification_status,
       verification_notes,
       verified_at
     )
     VALUES ($1, $2, $3, $4, 'pending', NULL, NULL)
     ON CONFLICT (user_id) DO UPDATE SET
       facility_license_number = EXCLUDED.facility_license_number,
       tin_number = EXCLUDED.tin_number,
       license_document_url = COALESCE(EXCLUDED.license_document_url, employer_profiles.license_document_url),
       verification_status = 'pending',
       verification_notes = NULL,
       verified_at = NULL,
       updated_at = NOW()
     RETURNING *`,
    [userId, facilityLicenseNumber, tinNumber, licenseDocumentUrl || null],
  );

  return result.rows[0];
};

const listForAdmin = async ({ status = "pending", role = "ALL" } = {}) => {
  const normalizedStatus = String(status || "pending").toLowerCase();
  const normalizedRole = String(role || "ALL").toUpperCase();
  const filterByStatus =
    normalizedStatus &&
    normalizedStatus !== "all" &&
    ["unverified", "pending", "verified", "rejected"].includes(normalizedStatus);

  const items = [];

  if (normalizedRole === "ALL" || normalizedRole === "EMPLOYEE") {
    const params = [];
    let statusWhere = "";
    if (filterByStatus) {
      params.push(normalizedStatus);
      statusWhere = `AND ep.verification_status = $1`;
    }

    const empRes = await query(
      `SELECT ep.id AS profile_id,
              u.id AS user_id,
              u.full_name,
              u.email,
              u.role,
              u.is_email_verified,
              ep.verification_status,
              ep.profession,
              ep.clinical_specialty,
              ep.license_number,
              ep.license_expiry_date,
              ep.license_document_url,
              ep.degree_document_url,
              ep.verification_notes,
              ep.verified_at,
              ep.updated_at AS submitted_at
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       WHERE u.role = 'EMPLOYEE' ${statusWhere}
       ORDER BY ep.updated_at DESC`,
      params,
    );

    items.push(
      ...empRes.rows.map((row) => ({
        profileId: row.profile_id,
        userId: row.user_id,
        name: row.full_name || "Healthcare Professional",
        fullName: row.full_name || "Healthcare Professional",
        email: row.email,
        role: "EMPLOYEE",
        isEmailVerified: Boolean(row.is_email_verified),
        verificationStatus: row.verification_status,
        profession: row.profession || null,
        clinicalSpecialty: row.clinical_specialty || null,
        licenseNumber: row.license_number || null,
        licenseExpiryDate: row.license_expiry_date || null,
        facilityLicenseNumber: null,
        tinNumber: null,
        licenseDocumentUrl: row.license_document_url || null,
        degreeDocumentUrl: row.degree_document_url || null,
        verificationNotes: row.verification_notes || null,
        verifiedAt: row.verified_at || null,
        submittedAt: row.submitted_at || null,
      })),
    );
  }

  if (normalizedRole === "ALL" || normalizedRole === "EMPLOYER") {
    const params = [];
    let statusWhere = "";
    if (filterByStatus) {
      params.push(normalizedStatus);
      statusWhere = `AND emp.verification_status = $1`;
    }

    const orgRes = await query(
      `SELECT emp.id AS profile_id,
              u.id AS user_id,
              u.full_name,
              u.email,
              u.role,
              u.is_email_verified,
              emp.company_name,
              emp.institution_type,
              emp.location,
              emp.verification_status,
              emp.facility_license_number,
              emp.tin_number,
              emp.license_document_url,
              emp.verification_notes,
              emp.verified_at,
              emp.updated_at AS submitted_at
       FROM employer_profiles emp
       JOIN users u ON u.id = emp.user_id
       WHERE u.role = 'EMPLOYER' ${statusWhere}
       ORDER BY emp.updated_at DESC`,
      params,
    );

    items.push(
      ...orgRes.rows.map((row) => ({
        profileId: row.profile_id,
        userId: row.user_id,
        name: row.company_name || row.full_name || "Healthcare Facility",
        fullName: row.full_name || row.company_name || "Healthcare Facility",
        email: row.email,
        role: "EMPLOYER",
        isEmailVerified: Boolean(row.is_email_verified),
        verificationStatus: row.verification_status,
        institutionType: row.institution_type || null,
        location: row.location || null,
        licenseNumber: null,
        licenseExpiryDate: null,
        facilityLicenseNumber: row.facility_license_number || null,
        tinNumber: row.tin_number || null,
        licenseDocumentUrl: row.license_document_url || null,
        degreeDocumentUrl: null,
        verificationNotes: row.verification_notes || null,
        verifiedAt: row.verified_at || null,
        submittedAt: row.submitted_at || null,
      })),
    );
  }

  items.sort(
    (a, b) =>
      new Date(b.submittedAt || 0).getTime() -
      new Date(a.submittedAt || 0).getTime(),
  );

  return items;
};

const reviewProfileVerification = async ({
  role,
  profileId,
  action,
  notes,
}) => {
  const normalizedRole = String(role || "").toUpperCase();
  const table =
    normalizedRole === "EMPLOYEE"
      ? "employee_profiles"
      : normalizedRole === "EMPLOYER"
        ? "employer_profiles"
        : null;

  if (!table) return null;

  const nextStatus = action === "approve" ? "verified" : "rejected";
  const nextNotes =
    action === "reject"
      ? String(notes || "").trim()
      : notes
        ? String(notes).trim()
        : null;

  try {
    const result = await query(
      `UPDATE ${table}
       SET verification_status = $1::varchar(20),
           verification_notes = $2,
           verified_at = CASE WHEN $1::text = 'verified' THEN NOW() ELSE NULL END,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [nextStatus, nextNotes, profileId],
    );
    return result.rows[0] || null;
  } catch (err) {
    if (err.code === "22P02") return null;
    throw err;
  }
};

module.exports = {
  getMyVerification,
  submitEmployeeVerification,
  submitEmployerVerification,
  listForAdmin,
  reviewProfileVerification,
};
