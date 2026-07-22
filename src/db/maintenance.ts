import mysql from "mysql2/promise";
import { getDbConfig } from "./config";

export const APP_TABLES = [
  "attendance_logs",
  "attendance",
  "audit_logs",
  "password_history",
  "holidays",
  "staff",
  "users",
  "system_settings",
  "system_settings_defaults",
  "sections",
  "shifts",
  "role_permissions",
  "roles",
  "permissions",
  "tenant_assets",
  "tenant_features",
  "tenants",
] as const;

async function withConnection<T>(fn: (conn: mysql.Connection) => Promise<T>): Promise<T> {
  const { host, port, user, password, database } = getDbConfig();
  const connection = await mysql.createConnection({ host, port, user, password, database });
  try {
    return await fn(connection);
  } finally {
    await connection.end();
  }
}

export async function clearAuditLogs(): Promise<{ cleared: number }> {
  return withConnection(async (conn) => {
    const [result] = await conn.query("DELETE FROM `audit_logs`");
    const header = result as mysql.ResultSetHeader;
    return { cleared: header.affectedRows ?? 0 };
  });
}

export async function clearAllData(): Promise<{ cleared: string[] }> {
  return withConnection(async (conn) => {
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");

    const cleared: string[] = [];
    for (const table of APP_TABLES) {
      try {
        await conn.query(`TRUNCATE TABLE \`${table}\``);
        cleared.push(table);
      } catch (error) {
        const err = error as { code?: string };
        if (err.code !== "ER_NO_SUCH_TABLE") throw error;
      }
    }

    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    return { cleared };
  });
}

export async function resetDatabase(): Promise<{ dropped: string[] }> {
  return withConnection(async (conn) => {
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");

    const allTables = [...APP_TABLES, "__drizzle_migrations"];
    const dropped: string[] = [];

    for (const table of allTables) {
      try {
        await conn.query(`DROP TABLE IF EXISTS \`${table}\``);
        dropped.push(table);
      } catch {
        // ignore individual drop failures
      }
    }

    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    return { dropped };
  });
}
