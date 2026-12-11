import api from "./apiClient.js";

export async function getMatches(role) {
  const endpoint = role === "EMPLOYER" ? "/match/employer" : "/match/employee";
  const response = await api.post(endpoint, {});
  return response.data?.data || response.data?.matches || [];
}
