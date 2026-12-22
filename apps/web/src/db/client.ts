import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

const globalForDb = globalThis as unknown as {
  __homeschoolTownSql?: ReturnType<typeof postgres>;
};

const client = globalForDb.__homeschoolTownSql ?? postgres(url);
if (process.env.NODE_ENV !== "production") {
  globalForDb.__homeschoolTownSql = client;
}

export const db = drizzle(client, { schema });