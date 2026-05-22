import { NextResponse } from 'next/server';
import { getDb, ensureTable } from '@/lib/db';

export async function GET() {
  try {
    const sql = getDb();
    await ensureTable(sql);
    const rows = await sql`SELECT data FROM dashboard WHERE id = 1`;
    if (rows.length === 0) {
      await sql`INSERT INTO dashboard (id, data) VALUES (1, '{}')`;
      return NextResponse.json({});
    }
    return NextResponse.json(rows[0].data);
  } catch (e) {
    console.error('GET /api/dashboard error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const data = await req.json();
    const sql = getDb();
    await ensureTable(sql);
    await sql`
      INSERT INTO dashboard (id, data)
      VALUES (1, ${JSON.stringify(data)})
      ON CONFLICT (id)
      DO UPDATE SET data = EXCLUDED.data
    `;
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('POST /api/dashboard error:', e);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
