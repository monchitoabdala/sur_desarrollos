import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://sur_admin:sur_local_dev_pw@localhost:5433/sur_desarrollos";

declare global {
  var __surPgPool: Pool | undefined;
}

export const pool =
  globalThis.__surPgPool ??
  new Pool({
    connectionString,
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.__surPgPool = pool;
}

export const db = drizzle(pool, { schema });
export { schema };
