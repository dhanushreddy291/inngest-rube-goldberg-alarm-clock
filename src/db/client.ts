import { Pool, type QueryResultRow } from "pg";

// Cache the pool on globalThis so Next.js dev hot-reloads don't leak connections.
const g = global as unknown as { __butlerPool?: Pool };

export function getPool(): Pool {
  if (!g.__butlerPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    const isLocal = /localhost|127\.0\.0\.1/.test(url);
    g.__butlerPool = new Pool({
      connectionString: url,
      max: 5,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
  }
  return g.__butlerPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
): Promise<{ rows: T[] }> {
  return getPool().query<T>(text, params);
}
