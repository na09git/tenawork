import api, { responseData } from "./apiClient.js";

const APPLICATIONS_ENDPOINT = "/applications";

// 1. Candidate: Submit a new job application
export async function createApplication(jobId, coverLetter = "") {
  return responseData(
    await api.post(APPLICATIONS_ENDPOINT, { jobId, coverLetter }),
  );
}

// 2. Candidate / Employer: Get applications (supports optional query filters like ?status=...&page=1)
export async function getApplications(params = {}) {
  return responseData(await api.get(APPLICATIONS_ENDPOINT, { params }));
}

const applicationService = {
  createApplication,
  getApplications,
};

export default applicationService;
