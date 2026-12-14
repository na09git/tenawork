import api, { responseData } from "./apiClient.js";

const EMPLOYERS_ENDPOINT = "/employers";

// 1. Employer: Get the logged-in employer's profile
export async function getEmployerProfile() {
  return responseData(await api.get(`${EMPLOYERS_ENDPOINT}/profile`));
}

// 2. Employer: Update the logged-in employer's profile
export async function updateEmployerProfile(profileData) {
  return responseData(
    await api.put(`${EMPLOYERS_ENDPOINT}/profile`, profileData),
  );
}

// 3. Employer: Get jobs created by the logged-in employer
export async function getEmployerJobs(params = {}) {
  const response = await api.get(`${EMPLOYERS_ENDPOINT}/me/jobs`, { params });
  return {
    jobs: response.data?.data || [],
    pagination: response.data?.pagination,
  };
}

// 4. Employer: Get a complete candidate's allowed dossier by user ID
export async function getCandidateProfile(candidateId) {
  return responseData(
    await api.get(`${EMPLOYERS_ENDPOINT}/candidates/${candidateId}`),
  );
}

const employerService = {
  getEmployerProfile,
  updateEmployerProfile,
  getEmployerJobs,
  getCandidateProfile,
};

export default employerService;
