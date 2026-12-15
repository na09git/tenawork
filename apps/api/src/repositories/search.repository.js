const { query } = require("../config/db");

const searchForEmployee = async (userId, pattern, limit) => {
  const [jobsRes, appsRes, savedRes] = await Promise.all([
    query(
      `SELECT j.id, j.title, j.city, j.location, j.work_type,
              COALESCE(NULLIF(TRIM(ep.company_name), ''), 'Healthcare employer') AS company_name
       FROM jobs j
       LEFT JOIN users u ON u.id = j.employer_id
       LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
       WHERE j.is_active = true
         AND COALESCE(u.is_suspended, false) = false
         AND (
           j.title ILIKE $1
           OR COALESCE(j.city, j.location, '') ILIKE $1
           OR COALESCE(j.description, '') ILIKE $1
           OR COALESCE(j.institution_type, '') ILIKE $1
           OR COALESCE(ep.company_name, '') ILIKE $1
         )
       ORDER BY j.created_at DESC
       LIMIT $2`,
      [pattern, limit],
    ),
    query(
      `SELECT a.id, a.job_id, a.status, j.title AS job_title,
              COALESCE(NULLIF(TRIM(ep.company_name), ''), 'Healthcare employer') AS company_name
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
       WHERE a.professional_id = $1
         AND (
           j.title ILIKE $2
           OR COALESCE(ep.company_name, '') ILIKE $2
           OR a.status::text ILIKE $2
         )
       ORDER BY a.applied_at DESC
       LIMIT $3`,
      [userId, pattern, limit],
    ),
    query(
      `SELECT s.job_id, j.title, j.city, j.location,
              COALESCE(NULLIF(TRIM(ep.company_name), ''), 'Healthcare employer') AS company_name
       FROM saved_jobs s
       JOIN jobs j ON j.id = s.job_id
       LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
       WHERE s.professional_id = $1
         AND (
           j.title ILIKE $2
           OR COALESCE(ep.company_name, '') ILIKE $2
           OR COALESCE(j.city, j.location, '') ILIKE $2
         )
       ORDER BY s.created_at DESC
       LIMIT $3`,
      [userId, pattern, limit],
    ),
  ]);

  const groups = [];
  if (jobsRes.rows.length > 0) {
    groups.push({
      key: "jobs",
      label: "Jobs",
      items: jobsRes.rows.map((row) => ({
        id: row.id,
        type: "job",
        title: row.title,
        subtitle: [row.company_name, row.city || row.location]
          .filter(Boolean)
          .join(" · "),
        href: `/jobs/${row.id}`,
      })),
    });
  }
  if (appsRes.rows.length > 0) {
    groups.push({
      key: "applications",
      label: "My Applications",
      items: appsRes.rows.map((row) => ({
        id: row.id,
        type: "application",
        title: row.job_title,
        subtitle: [row.company_name, row.status].filter(Boolean).join(" · "),
        href: "/pro/applications",
      })),
    });
  }
  if (savedRes.rows.length > 0) {
    groups.push({
      key: "saved",
      label: "Saved Jobs",
      items: savedRes.rows.map((row) => ({
        id: row.job_id,
        type: "saved_job",
        title: row.title,
        subtitle: [row.company_name, row.city || row.location]
          .filter(Boolean)
          .join(" · "),
        href: "/pro/saved",
      })),
    });
  }

  return groups;
};

const searchForEmployer = async (userId, pattern, limit) => {
  const [jobsRes, applicantsRes, candidatesRes] = await Promise.all([
    query(
      `SELECT id, title, city, location, is_active
       FROM jobs
       WHERE employer_id = $1
         AND (
           title ILIKE $2
           OR COALESCE(city, location, '') ILIKE $2
           OR COALESCE(description, '') ILIKE $2
           OR COALESCE(institution_type, '') ILIKE $2
         )
       ORDER BY created_at DESC
       LIMIT $3`,
      [userId, pattern, limit],
    ),
    query(
      `SELECT a.id AS application_id, a.job_id, a.status,
              j.title AS job_title,
              COALESCE(NULLIF(TRIM(u.full_name), ''), 'Professional') AS applicant_name,
              ep.profession
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN users u ON u.id = a.professional_id
       LEFT JOIN employee_profiles ep ON ep.user_id = u.id
       WHERE j.employer_id = $1
         AND COALESCE(u.is_suspended, false) = false
         AND (
           COALESCE(u.full_name, '') ILIKE $2
           OR COALESCE(ep.profession, '') ILIKE $2
           OR COALESCE(ep.clinical_specialty, '') ILIKE $2
           OR j.title ILIKE $2
         )
       ORDER BY a.applied_at DESC
       LIMIT $3`,
      [userId, pattern, limit],
    ),
    query(
      `SELECT u.id AS user_id,
              COALESCE(NULLIF(TRIM(u.full_name), ''), 'Healthcare Professional') AS full_name,
              ep.profession, ep.clinical_specialty, ep.location
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       WHERE u.role = 'EMPLOYEE'
         AND ep.is_complete = true
         AND COALESCE(u.is_suspended, false) = false
         AND (
           COALESCE(u.full_name, '') ILIKE $1
           OR COALESCE(ep.profession, '') ILIKE $1
           OR COALESCE(ep.clinical_specialty, '') ILIKE $1
           OR COALESCE(ep.location, '') ILIKE $1
         )
       ORDER BY ep.updated_at DESC NULLS LAST
       LIMIT $2`,
      [pattern, limit],
    ),
  ]);

  const groups = [];
  if (jobsRes.rows.length > 0) {
    groups.push({
      key: "jobs",
      label: "Your Job Postings",
      items: jobsRes.rows.map((row) => ({
        id: row.id,
        type: "job",
        title: row.title,
        subtitle: [row.is_active ? "Open" : "Closed", row.city || row.location]
          .filter(Boolean)
          .join(" · "),
        href: `/employer/jobs/${row.id}/edit`,
      })),
    });
  }
  if (applicantsRes.rows.length > 0) {
    groups.push({
      key: "applicants",
      label: "Applicants",
      items: applicantsRes.rows.map((row) => ({
        id: row.application_id,
        type: "applicant",
        title: row.applicant_name,
        subtitle: [row.profession, row.job_title, row.status]
          .filter(Boolean)
          .join(" · "),
        href: `/employer/jobs/${row.job_id}/applications`,
      })),
    });
  }
  if (candidatesRes.rows.length > 0) {
    groups.push({
      key: "candidates",
      label: "Candidates",
      items: candidatesRes.rows.map((row) => ({
        id: row.user_id,
        type: "candidate",
        title: row.full_name,
        subtitle: [row.profession, row.clinical_specialty, row.location]
          .filter(Boolean)
          .join(" · "),
        href: `/employer/candidates/${row.user_id}`,
      })),
    });
  }

  return groups;
};

const searchForAdmin = async (pattern, limit) => {
  const [empVerifRes, orgVerifRes, jobsRes] = await Promise.all([
    query(
      `SELECT ep.id, ep.verification_status, ep.license_number, u.full_name, u.email
       FROM employee_profiles ep
       JOIN users u ON u.id = ep.user_id
       WHERE COALESCE(u.full_name, '') ILIKE $1
          OR COALESCE(u.email, '') ILIKE $1
          OR COALESCE(ep.license_number, '') ILIKE $1
       ORDER BY ep.updated_at DESC NULLS LAST
       LIMIT $2`,
      [pattern, limit],
    ),
    query(
      `SELECT emp.id, emp.verification_status, emp.company_name, emp.facility_license_number, u.full_name, u.email
       FROM employer_profiles emp
       JOIN users u ON u.id = emp.user_id
       WHERE COALESCE(emp.company_name, '') ILIKE $1
          OR COALESCE(u.full_name, '') ILIKE $1
          OR COALESCE(u.email, '') ILIKE $1
          OR COALESCE(emp.facility_license_number, '') ILIKE $1
       ORDER BY emp.updated_at DESC NULLS LAST
       LIMIT $2`,
      [pattern, limit],
    ),
    query(
      `SELECT j.id, j.title, j.city, j.location,
              COALESCE(NULLIF(TRIM(ep.company_name), ''), 'Healthcare employer') AS company_name
       FROM jobs j
       LEFT JOIN users u ON u.id = j.employer_id
       LEFT JOIN employer_profiles ep ON ep.user_id = j.employer_id
       WHERE j.is_active = true
         AND COALESCE(u.is_suspended, false) = false
         AND (
           j.title ILIKE $1
           OR COALESCE(ep.company_name, '') ILIKE $1
         )
       ORDER BY j.created_at DESC
       LIMIT $2`,
      [pattern, limit],
    ),
  ]);

  const verificationItems = [
    ...empVerifRes.rows.map((row) => ({
      id: `emp-${row.id}`,
      type: "verification",
      title: row.full_name || row.email,
      subtitle: ["Professional", row.verification_status, row.license_number]
        .filter(Boolean)
        .join(" · "),
      href: `/admin/verifications?role=EMPLOYEE&status=${encodeURIComponent(row.verification_status || "submitted")}`,
    })),
    ...orgVerifRes.rows.map((row) => ({
      id: `org-${row.id}`,
      type: "verification",
      title: row.company_name || row.full_name || row.email,
      subtitle: [
        "Employer",
        row.verification_status,
        row.facility_license_number,
      ]
        .filter(Boolean)
        .join(" · "),
      href: `/admin/verifications?role=EMPLOYER&status=${encodeURIComponent(row.verification_status || "submitted")}`,
    })),
  ].slice(0, limit);

  const groups = [];
  if (verificationItems.length > 0) {
    groups.push({
      key: "verifications",
      label: "Verification Submissions",
      items: verificationItems,
    });
  }
  if (jobsRes.rows.length > 0) {
    groups.push({
      key: "jobs",
      label: "Active Jobs",
      items: jobsRes.rows.map((row) => ({
        id: row.id,
        type: "job",
        title: row.title,
        subtitle: [row.company_name, row.city || row.location]
          .filter(Boolean)
          .join(" · "),
        href: `/jobs/${row.id}`,
      })),
    });
  }

  return groups;
};

const searchByRole = async ({ userId, role, q, limit = 5 }) => {
  const trimmed = String(q || "").trim().slice(0, 100);
  if (trimmed.length < 2) {
    return { query: trimmed, groups: [] };
  }

  const safeLimit = Math.min(10, Math.max(1, parseInt(limit, 10) || 5));
  const pattern = `%${trimmed}%`;

  let groups = [];
  if (role === "EMPLOYER") {
    groups = await searchForEmployer(userId, pattern, safeLimit);
  } else if (role === "ADMIN") {
    groups = await searchForAdmin(pattern, safeLimit);
  } else {
    groups = await searchForEmployee(userId, pattern, safeLimit);
  }

  return { query: trimmed, groups };
};

module.exports = {
  searchByRole,
};
