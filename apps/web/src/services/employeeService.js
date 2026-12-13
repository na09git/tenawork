import api, { responseData } from "./apiClient.js";

const EMPLOYEES_ENDPOINT = "/employees";

// 1. Employee: Get the logged-in employee's profile
export async function getEmployeeProfile() {
  return responseData(await api.get(`${EMPLOYEES_ENDPOINT}/profile`));
}

// 2. Employee: Update the logged-in employee's profile
export async function updateEmployeeProfile(profileData) {
  return responseData(
    await api.put(`${EMPLOYEES_ENDPOINT}/profile`, profileData),
  );
}

const employeeService = {
  getEmployeeProfile,
  updateEmployeeProfile,
};

export default employeeService;
