import api, { responseData } from "./apiClient.js";

export async function getProfile(role) {
  const path =
    role === "EMPLOYER" ? "/employers/profile" : "/employees/profile";
  return responseData(await api.get(path));
}

export async function updateProfile(role, values) {
  const path =
    role === "EMPLOYER" ? "/employers/profile" : "/employees/profile";
  return responseData(await api.put(path, values));
}
