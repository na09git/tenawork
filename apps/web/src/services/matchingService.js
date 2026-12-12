// src/services/matchingService.js
import api, { responseData } from "./apiClient.js";

export async function getEmployeeMatches({ signal, ...filters } = {}) {
  const res = await api.post("/matches/employee", filters, { signal });
  return responseData(res);
}

export async function getEmployerMatches({ signal, ...filters } = {}) {
  const res = await api.post("/matches/employer", filters, { signal });
  return responseData(res);
}

export async function dismissMatch(jobId) {
  const res = await api.post("/matches/dismiss", { jobId });
  return responseData(res);
}

export async function restoreMatch(jobId) {
  const res = await api.post("/matches/restore", { jobId });
  return responseData(res);
}

export default getEmployeeMatches;
