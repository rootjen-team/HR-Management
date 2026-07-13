import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";
import { getDbConfig } from "./config";

declare global {
  var __dineNMeDbPool: mysql.Pool | undefined;
}

function createPool(): mysql.Pool {
  const { host, port, user, password, database } = getDbConfig();

  return mysql.createPool({
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 1,
    maxIdle: 0,
    idleTimeout: 5_000,
    queueLimit: 50,
    connectTimeout: 20_000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  });
}

if (!globalThis.__dineNMeDbPool) {
  globalThis.__dineNMeDbPool = createPool();
}

export const db = drizzle(globalThis.__dineNMeDbPool, { schema, mode: "default" });

export async function closeDbPool(): Promise<void> {
  if (globalThis.__dineNMeDbPool) {
    await globalThis.__dineNMeDbPool.end();
    globalThis.__dineNMeDbPool = undefined;
  }
}
