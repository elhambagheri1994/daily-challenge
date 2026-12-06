import { defineConfig } from "drizzle-kit";
import { readFileSync } from "node:fs";

// drizzle-kit loads .env but not .env.local (where neon init writes credentials).
// Migrations/DDL run over the UNPOOLED (direct) connection — PgBouncer's
// transaction pooling can interfere with schema operations. Falls back to
// DATABASE_URL when the unpooled variable is absent.
function databaseUrl(): string {
  if (process.env.DATABASE_URL_UNPOOLED) return process.env.DATABASE_URL_UNPOOLED;
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const envFile = readFileSync(".env.local", "utf8");
    const match = envFile.match(/^DATABASE_URL=(.*)$/m);
    if (match?.[1]) return match[1].replace(/^["']|["']$/g, "");
  } catch {
    // fall through
  }
  return "";
}

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl(),
  },
});
