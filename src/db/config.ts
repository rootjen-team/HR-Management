export function getDbConfig() {
  const host = process.env.DB_HOST || "localhost";
  const port = Number(process.env.DB_PORT || "3306");
  const user = process.env.DB_USER || "root";
  const password = process.env.DB_PASSWORD || "";
  const database = process.env.DB_NAME || "dine_n_me";

  return { host, port, user, password, database };
}

/** Shared hosting (e.g. sql12832903) often allows only ~5 connections per user total. */
export function getPoolSize(): number {
  const raw = Number(process.env.DB_POOL_SIZE || "1");
  if (Number.isNaN(raw) || raw < 1) return 1;
  return Math.min(Math.floor(raw), 3);
}

export function getDatabaseUrl(): string {
  const { host, port, user, password, database } = getDbConfig();
  const encodedPassword = encodeURIComponent(password);
  return `mysql://${user}:${encodedPassword}@${host}:${port}/${database}`;
}
