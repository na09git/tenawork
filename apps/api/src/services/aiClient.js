const axios = require("axios");

const aiClient = axios.create({
  baseURL: process.env.AI_ENGINE_URL || "http://127.0.0.1:8000",
  timeout: 10000,
});

const matchEmployee = async (preferences, jobs) => {
  try {
    const response = await aiClient.post("/match/employee", {
      preferences,
      jobs,
    });
    return response.data;
  } catch (error) {
    const status = error.response?.status
      ? ` (HTTP ${error.response.status})`
      : "";
    console.error(
      `AI Engine request failed [POST /match/employee]${status}:`,
      error.response?.data || error.message,
    );
    return { matches: [] };
  }
};

const matchEmployer = async (desiredProfile, candidates) => {
  try {
    const response = await aiClient.post("/match/employer", {
      desired_profile: desiredProfile,
      candidates,
    });
    return response.data;
  } catch (error) {
    const status = error.response?.status
      ? ` (HTTP ${error.response.status})`
      : "";
    console.error(
      `AI Engine request failed [POST /match/employer]${status}:`,
      error.response?.data || error.message,
    );
    return { matches: [] };
  }
};

module.exports = {
  matchEmployee,
  matchEmployer,
};
