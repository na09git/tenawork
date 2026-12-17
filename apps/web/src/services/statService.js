import api, { responseData } from "./apiClient"; // your existing axios/fetch client

export async function getPublicStats() {
  return responseData(await api.get("/stats/public"));
}
