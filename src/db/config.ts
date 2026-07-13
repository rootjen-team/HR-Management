export function getDbConfig() {
  const host = process.env.DB_HOST || "localhost";
  const port = Number(process.env.DB_PORT || "3306");
  const user = process.env.DB_USER || "root";
  const password = process.env.DB_PASSWORD || "";
  const database = process.env.DB_NAME || "dine_n_me";

  return { host, port, user, password, database };
}

export function getDatabaseUrl(): string {
  const { host, port, user, password, database } = getDbConfig();
  const encodedPassword = encodeURIComponent(password);
  return `mysql://${user}:${encodedPassword}@${host}:${port}/${database}`;
}
