import dotenv from "dotenv";
import path from "node:path";
import { migrate as migrateNeon } from "drizzle-orm/neon-serverless/migrator";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import pg from "pg";
import ws from "ws";

dotenv.config({ path: ".env.local" });
dotenv.config();

neonConfig.webSocketConstructor = ws;

function isNeonUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".neon.tech");
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Set DATABASE_URL_DIRECT (preferred for Neon) or DATABASE_URL before running pnpm db:migrate.",
    );
  }

  const migrationsFolder = path.resolve(process.cwd(), "drizzle");

  if (isNeonUrl(url)) {
    const pool = new NeonPool({ connectionString: url });
    try {
      const db = drizzleNeon(pool);
      await migrateNeon(db, { migrationsFolder });
    } finally {
      await pool.end();
    }
  } else {
    const pool = new pg.Pool({ connectionString: url });
    try {
      const db = drizzlePg(pool);
      await migratePg(db, { migrationsFolder });
    } finally {
      await pool.end();
    }
  }

  console.log("Migrations applied successfully.");
}

main().catch((err: unknown) => {
  console.error("Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
