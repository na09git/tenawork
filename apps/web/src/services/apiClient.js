import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("tenawork.accessToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function responseData(response) {
  return response.data?.data ?? response.data;
}

export function getErrorMessage(error) {
  return (
    error.response?.data?.message ||
    error.response?.data?.error ||
    error.message ||
    "Request failed"
  );
}

export default api;
