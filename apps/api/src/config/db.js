// FILE: src/config/db.js
const { Pool } = require("pg");
const { buildPostgresConfig } = require("../../database/connectionConfig");
require("dotenv").config();

const pool = new Pool(buildPostgresConfig());

pool.on("error", (err) => {
  console.error("Unexpected error on idle client", err);
});

// Test connection on startup
pool.query("SELECT 1").catch((err) => {
  console.error("Failed to connect to database on startup:", err.message);
  process.exit(-1);
});

const query = (text, params) => pool.query(text, params);

module.exports = {
  query,
  pool,
};
