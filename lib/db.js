import { neon } from '@neondatabase/serverless';

export function getDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Check your .env.local file.');
  }
  return neon(process.env.DATABASE_URL);
}

export async function ensureTable(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS dashboard (
      id   INT PRIMARY KEY DEFAULT 1,
      data JSONB NOT NULL DEFAULT '{}'
    )
  `;
}
