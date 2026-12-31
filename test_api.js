const jwt = require("jsonwebtoken");
const axios = require("axios");
require("dotenv").config({ path: "apps/api/.env" });

const token = jwt.sign(
  { id: "556267ca-743a-4c86-a347-50fd781380f9", role: "EMPLOYER" },
  process.env.JWT_SECRET,
);

axios
  .post(
    "http://localhost:3002/api/match/employer",
    {},
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  )
  .then((res) => {
    console.log("Status:", res.status);
    console.log("Data:", res.data);
  })
  .catch((err) => {
    console.log("Error status:", err.response?.status);
    console.log("Error data:", err.response?.data);
  });
