const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const migrationsDir = path.join(__dirname, "migrations");
const baselinePath = path.join(__dirname, "schema.sql");

const clientConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.DB_SSL === "false"
          ? false
          : { rejectUnauthorized: false },
    }
  : {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    };

const checksum = (contents) =>
  crypto.createHash("sha256").update(contents).digest("hex");

async function executeSqlFile(name, contents) {
  await client.query("BEGIN");
  try {
    await client.query(contents);
    if (name !== "baseline") {
      await client.query(
        "INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)",
        [name, checksum(contents)],
      );
    }
    await client.query("COMMIT");
    console.log(`Applied ${name}`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

const client = new Client(clientConfig);

async function migrate() {
  await client.connect();
  await client.query("SELECT pg_advisory_lock(hashtext('tenawork:schema-migrations'))");

  try {
    await executeSqlFile("baseline", fs.readFileSync(baselinePath, "utf8"));
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const names = fs
      .readdirSync(migrationsDir)
      .filter((name) => /^\d+_.+\.sql$/.test(name))
      .sort();

    for (const name of names) {
      const contents = fs.readFileSync(path.join(migrationsDir, name), "utf8");
      const digest = checksum(contents);
      const applied = await client.query(
        "SELECT checksum FROM schema_migrations WHERE name = $1",
        [name],
      );

      if (applied.rows.length) {
        if (applied.rows[0].checksum.trim() !== digest) {
          throw new Error(
            `Migration checksum changed after it was applied: ${name}. Restore the applied migration file before continuing.`,
          );
        }
        console.log(`Already applied ${name}`);
        continue;
      }

      await executeSqlFile(name, contents);
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext('tenawork:schema-migrations'))");
    await client.end();
  }
}

migrate().catch((error) => {
  console.error("Database migration failed:", error.message);
  process.exitCode = 1;
  client.end().catch(() => {});
});
