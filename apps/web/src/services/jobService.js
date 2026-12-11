import api, { responseData } from "./apiClient.js";

export async function listJobs(params = {}) {
  const response = await api.get("/jobs", { params });
  return {
    jobs: response.data?.data || [],
    pagination: response.data?.pagination,
  };
}

export async function getJob(id) {
  return responseData(await api.get(`/jobs/${id}`));
}

export async function createApplication(jobId, coverLetter = "") {
  return responseData(await api.post("/applications", { jobId, coverLetter }));
}
