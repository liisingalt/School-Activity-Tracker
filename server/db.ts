import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool, { schema });

const NEON_DISABLED_PATTERNS = [
  "endpoint has been disabled",
  "endpoint is disabled",
  "the endpoint has been disabled",
  "connection refused",
  "ECONNREFUSED",
  "cannot connect",
];

function isRetryableError(err: unknown): boolean {
  const msg = String(err).toLowerCase();
  return NEON_DISABLED_PATTERNS.some(p => msg.includes(p.toLowerCase()));
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 5,
  baseDelayMs = 2000,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;

      if (!isRetryableError(err) || attempt === maxAttempts) {
        throw err;
      }

      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      console.log(
        `[db] Neon endpoint not ready (katse ${attempt}/${maxAttempts}). ` +
        `Ootan ${delay / 1000}s enne uut katset... Viga: ${String(err).split("\n")[0]}`
      );

      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}
