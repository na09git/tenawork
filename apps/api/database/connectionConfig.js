const SSL_CONNECTION_PARAMETERS = [
  "ssl",
  "sslmode",
  "sslrootcert",
  "sslcert",
  "sslkey",
  "sslnegotiation",
  "uselibpqcompat",
];

const withoutConnectionStringSslOptions = (connectionString) => {
  const url = new URL(connectionString);
  for (const parameter of SSL_CONNECTION_PARAMETERS) {
    url.searchParams.delete(parameter);
  }
  return url.toString();
};

const buildPostgresConfig = (env = process.env) => {
  const sslEnabled =
    env.NODE_ENV === "production" || env.DB_SSL === "true";
  const ca = env.DB_SSL_CA?.replace(/\\n/g, "\n").trim();
  const ssl = sslEnabled
    ? { rejectUnauthorized: true, ...(ca ? { ca } : {}) }
    : false;

  if (env.DATABASE_URL) {
    return {
      connectionString: withoutConnectionStringSslOptions(env.DATABASE_URL),
      ssl,
    };
  }

  return {
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    ssl,
  };
};

module.exports = { buildPostgresConfig };
