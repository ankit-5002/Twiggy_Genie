import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import pg from "pg";
import ws from "ws";
import * as schema from "./schema";

neonConfig.webSocketConstructor = ws;

export type AppDb =
  | ReturnType<typeof drizzleNeon<typeof schema>>
  | ReturnType<typeof drizzlePg<typeof schema>>;

function isNeonUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".neon.tech");
  } catch {
    return false;
  }
}

export function createDbClient(connectionString: string): {
  db: AppDb;
  close: () => Promise<void>;
} {
  if (isNeonUrl(connectionString)) {
    const pool = new NeonPool({ connectionString });
    return {
      db: drizzleNeon(pool, { schema }),
      close: () => pool.end(),
    };
  }

  const pool = new pg.Pool({ connectionString });
  return {
    db: drizzlePg(pool, { schema }),
    close: () => pool.end(),
  };
}

let singleton: ReturnType<typeof createDbClient> | null = null;

export function getDb(): AppDb {
  if (!singleton) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is required to initialize the database client.");
    }
    singleton = createDbClient(url);
  }
  return singleton.db;
}
