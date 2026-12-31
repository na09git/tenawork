import api, { responseData } from "./apiClient.js";

export async function listApprovedTestimonials() {
  const data = responseData(await api.get("/testimonials"));
  return Array.isArray(data) ? data : [];
}

export async function getMyTestimonial() {
  return responseData(await api.get("/testimonials/me"));
}

export async function getTestimonialEligibility() {
  return responseData(await api.get("/testimonials/eligibility"));
}

export async function listAdminTestimonials(status) {
  const params = status && status !== "all" ? { status } : {};
  const data = responseData(await api.get("/testimonials/admin", { params }));
  return Array.isArray(data) ? data : [];
}

export async function createTestimonial(payload) {
  return responseData(await api.post("/testimonials", payload));
}

export async function updateMyTestimonial(payload) {
  return responseData(await api.put("/testimonials/me", payload));
}

export async function withdrawMyTestimonial() {
  await api.delete("/testimonials/me");
}

export async function reviewTestimonial(id, status) {
  return responseData(await api.patch(`/testimonials/admin/${id}`, { status }));
}

export async function deleteTestimonial(id) {
  await api.delete(`/testimonials/admin/${id}`);
}
