import api, { responseData } from "./apiClient.js";

const JOBS_ENDPOINT = "/jobs";

// 1. Public: Get all jobs (supports optional query filters like ?city=...&page=1)
export async function listJobs(params = {}) {
  const response = await api.get(JOBS_ENDPOINT, { params });
  return {
    jobs: response.data?.data || [],
    pagination: response.data?.pagination,
  };
}

// 2. Public: Get available cities for filtering
export async function getAvailableCities() {
  return responseData(await api.get(`${JOBS_ENDPOINT}/cities`));
}

// 3. Public: Get single job details by ID
export async function getJob(id) {
  return responseData(await api.get(`${JOBS_ENDPOINT}/${id}`));
}

// 4. Employer: Get jobs created by the logged-in employer
export async function getMyJobs(params = {}) {
  const response = await api.get(`${JOBS_ENDPOINT}/my-jobs`, { params });
  return {
    jobs: response.data?.data || [],
    pagination: response.data?.pagination,
  };
}

// 4b. Employer: Get a single owned job by ID (including draft/inactive jobs)
export async function getMyJobById(id) {
  return responseData(await api.get(`${JOBS_ENDPOINT}/my-jobs/${id}`));
}

// 5. Employer: Get all applicants for a specific job
export async function getJobApplicants(jobId, params = {}) {
  return responseData(
    await api.get(`${JOBS_ENDPOINT}/${jobId}/applications`, { params }),
  );
}

// 6. Employer: Create a new job posting
export async function createJob(jobData) {
  return responseData(await api.post(JOBS_ENDPOINT, jobData));
}

// 7. Employer: Update an existing job posting
export async function updateJob(id, jobData) {
  return responseData(await api.put(`${JOBS_ENDPOINT}/${id}`, jobData));
}

// 8. Employer: Delete a job posting
export async function deleteJob(id) {
  return responseData(await api.delete(`${JOBS_ENDPOINT}/${id}`));
}

// 9. Candidate: Apply to a job (kept from your original file)
export async function createApplication(jobId, coverLetter = "") {
  return responseData(await api.post("/applications", { jobId, coverLetter }));
}

// Optional default export if any component imports `jobService` as an object
const jobService = {
  listJobs,
  getJobs: listJobs, // alias
  getAvailableCities,
  getJob,
  getJobById: getJob, // alias
  getMyJobs,
  getMyJobById,
  getJobApplicants,
  createJob,
  updateJob,
  deleteJob,
  createApplication,
};

export default jobService;
