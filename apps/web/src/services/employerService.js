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

const employerService = {
  getEmployerProfile,
  updateEmployerProfile,
  getEmployerJobs,
};

export default employerService;
