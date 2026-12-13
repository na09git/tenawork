import api, { responseData } from "./apiClient.js";

const MATCHES_ENDPOINT = "/matches";

// 1. Employee: Get matched jobs for the logged-in employee
export async function getEmployeeMatches(filters = {}, config = {}) {
  return responseData(
    await api.post(`${MATCHES_ENDPOINT}/employee`, filters, config),
  );
}

// 2. Employer: Get matched candidates/employees for the logged-in employer
export async function getEmployerMatches(payload = {}) {
  return responseData(await api.post(`${MATCHES_ENDPOINT}/employer`, payload));
}

// 3. Employee: Dismiss a job match
export async function dismissMatch(jobId) {
  return responseData(await api.post(`${MATCHES_ENDPOINT}/dismiss`, { jobId }));
}

// 4. Employee: Restore a previously dismissed job match
export async function restoreMatch(jobId) {
  return responseData(await api.post(`${MATCHES_ENDPOINT}/restore`, { jobId }));
}

const matchService = {
  getEmployeeMatches,
  getEmployerMatches,
  dismissMatch,
  restoreMatch,
};

export default matchService;
