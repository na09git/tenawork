const test = require("node:test");
const assert = require("node:assert/strict");
const { Client } = require("pg");
const { buildPostgresConfig } = require("../database/connectionConfig");

const databaseUrl = "postgresql://dbuser:secret@db.example.test:5432/tenawork";

test("production database connections verify certificates by default", () => {
  const config = buildPostgresConfig({
    NODE_ENV: "production",
    DATABASE_URL: databaseUrl,
  });
  const client = new Client(config);

  assert.equal(client.connectionParameters.ssl.rejectUnauthorized, true);
  assert.equal(client.connectionParameters.ssl.ca, undefined);
});

test("provider CA is passed to both the pool/client TLS options and supports escaped newlines", () => {
  const ca = "-----BEGIN CERTIFICATE-----\\nprovider-ca\\n-----END CERTIFICATE-----";
  const config = buildPostgresConfig({
    NODE_ENV: "production",
    DATABASE_URL: databaseUrl,
    DB_SSL_CA: ca,
  });
  const client = new Client(config);

  assert.equal(client.connectionParameters.ssl.rejectUnauthorized, true);
  assert.equal(
    client.connectionParameters.ssl.ca,
    "-----BEGIN CERTIFICATE-----\nprovider-ca\n-----END CERTIFICATE-----",
  );
});

test("local development stays unencrypted unless DB_SSL=true", () => {
  const config = buildPostgresConfig({
    NODE_ENV: "development",
    DATABASE_URL: databaseUrl,
  });
  assert.equal(new Client(config).connectionParameters.ssl, false);

  const localTlsConfig = buildPostgresConfig({
    NODE_ENV: "development",
    DATABASE_URL: databaseUrl,
    DB_SSL: "true",
  });
  assert.equal(
    new Client(localTlsConfig).connectionParameters.ssl.rejectUnauthorized,
    true,
  );
});

test("DATABASE_URL SSL parameters cannot override application TLS policy", () => {
  const sslParams =
    "?sslmode=disable&ssl=no-verify&sslrootcert=%2Ftmp%2Fprovider-ca.pem&sslcert=%2Ftmp%2Fclient.pem&sslkey=%2Ftmp%2Fclient.key&sslnegotiation=direct&uselibpqcompat=true";
  const config = buildPostgresConfig({
    NODE_ENV: "production",
    DATABASE_URL: `${databaseUrl}${sslParams}`,
  });
  const client = new Client(config);

  assert.equal(client.connectionParameters.ssl.rejectUnauthorized, true);
  for (const parameter of [
    "sslmode",
    "ssl",
    "sslrootcert",
    "sslcert",
    "sslkey",
    "sslnegotiation",
    "uselibpqcompat",
  ]) {
    assert.equal(new URL(config.connectionString).searchParams.has(parameter), false);
  }
});

test("host-based database settings use the same TLS policy", () => {
  const config = buildPostgresConfig({
    NODE_ENV: "production",
    DB_HOST: "db.example.test",
    DB_PORT: "5432",
    DB_NAME: "tenawork",
    DB_USER: "dbuser",
    DB_PASSWORD: "secret",
    DB_SSL_CA: "provider-ca",
  });
  const client = new Client(config);

  assert.equal(client.connectionParameters.ssl.rejectUnauthorized, true);
  assert.equal(client.connectionParameters.ssl.ca, "provider-ca");
});
