import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";
import { getDbConfig, getPoolSize } from "./config";

declare global {
  var __dineNMeDbPool: mysql.Pool | undefined;
}

function createPool(): mysql.Pool {
  const { host, port, user, password, database } = getDbConfig();
  const connectionLimit = getPoolSize();

  return mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit,
    maxIdle: connectionLimit,
    idleTimeout: 30_000,
    queueLimit: 0,
  });
}

// Reuse one pool per Node process (prevents HMR/dev from opening new pools on every reload)
const pool = globalThis.__dineNMeDbPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalThis.__dineNMeDbPool = pool;
}

export const db = drizzle(pool, { schema, mode: "default" });
