import api, { responseData } from "./apiClient.js";

const SAVED_JOBS_ENDPOINT = "/saved-jobs";

export async function getSavedJobs() {
  return responseData(await api.get(SAVED_JOBS_ENDPOINT));
}

export async function saveJob(jobId) {
  return responseData(await api.post(SAVED_JOBS_ENDPOINT, { jobId }));
}

export async function unsaveJob(jobId) {
  return responseData(await api.delete(`${SAVED_JOBS_ENDPOINT}/${jobId}`));
}

const savedJobService = {
  getSavedJobs,
  saveJob,
  unsaveJob,
};

export default savedJobService;
