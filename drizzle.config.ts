import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { getDbConfig } from "./src/db/config";

const { host, port, user, password, database } = getDbConfig();

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    host,
    port,
    user,
    password,
    database,
  },
});
