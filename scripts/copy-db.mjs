// One-time move of all data from the old database (Singapore) to the new one (US East, next to Netlify's servers).
// Runs during the Netlify build, after `prisma db push` has created the tables in the new database.
//
//   OLD_DB_DATABASE_URL_UNPOOLED = old database (direct URL)    -> copied FROM
//   DB_DATABASE_URL_UNPOOLED     = new database (direct URL)    -> copied TO
//
// Safe to leave in place: it does nothing when OLD_DB_DATABASE_URL_UNPOOLED is not set, when both URLs point to the
// same database, or when the new database already has users (i.e. the copy already happened).
// If anything fails, the build fails and the live site keeps running on the previous deploy.
import pg from 'pg';

const from = process.env.OLD_DB_DATABASE_URL_UNPOOLED;
const to = process.env.DB_DATABASE_URL_UNPOOLED || process.env.DB_DATABASE_URL;
const SKIP = new Set(['RateLimit', '_prisma_migrations']);
const BATCH = 200;

const log = (...a) => console.log('[copy-db]', ...a);

async function main() {
  if (!from) { log('OLD_DB_DATABASE_URL_UNPOOLED not set: nothing to copy.'); return; }
  if (!to) throw new Error('DB_DATABASE_URL_UNPOOLED is not set');
  if (from === to) { log('Old and new URLs are the same: nothing to copy.'); return; }

  const src = new pg.Client({ connectionString: from });
  const dst = new pg.Client({ connectionString: to });
  await src.connect();
  await dst.connect();
  try {
    const users = await dst.query('SELECT count(*)::int AS n FROM "User"');
    if (users.rows[0].n > 0) { log(`New database already has ${users.rows[0].n} users: copy already done, skipping.`); return; }

    // Tables in the new database, ordered so that referenced tables are filled first.
    const tables = (await dst.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`))
      .rows.map((r) => r.table_name).filter((t) => !SKIP.has(t));
    const fks = (await dst.query(`
      SELECT tc.table_name AS child, ccu.table_name AS parent
      FROM information_schema.table_constraints tc
      JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name AND tc.table_schema = ccu.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'`)).rows;
    const order = [];
    const pending = new Set(tables);
    while (pending.size) {
      const ready = [...pending].filter((t) => !fks.some((f) => f.child === t && f.parent !== t && pending.has(f.parent)));
      if (!ready.length) throw new Error(`Circular foreign keys among: ${[...pending].join(', ')}`);
      for (const t of ready.sort()) { order.push(t); pending.delete(t); }
    }

    const srcTables = new Set((await src.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`)).rows.map((r) => r.table_name));

    await dst.query('BEGIN');
    let total = 0;
    for (const t of order) {
      if (!srcTables.has(t)) { log(`${t}: not in old database (new table), skipped`); continue; }
      const dstCols = (await dst.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t])).rows.map((r) => r.column_name);
      const srcCols = new Set((await src.query(`SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, [t])).rows.map((r) => r.column_name));
      const cols = dstCols.filter((c) => srcCols.has(c));
      const list = cols.map((c) => `"${c}"`).join(', ');
      const rows = (await src.query(`SELECT ${list} FROM "${t}"`)).rows;
      for (let i = 0; i < rows.length; i += BATCH) {
        const chunk = rows.slice(i, i + BATCH);
        const values = [];
        const tuples = chunk.map((row, r) => `(${cols.map((c, k) => { values.push(prep(row[c])); return `$${r * cols.length + k + 1}`; }).join(', ')})`);
        await dst.query(`INSERT INTO "${t}" (${list}) VALUES ${tuples.join(', ')} ON CONFLICT DO NOTHING`, values);
      }
      // Verify every row arrived.
      const n = (await dst.query(`SELECT count(*)::int AS n FROM "${t}"`)).rows[0].n;
      if (n < rows.length) throw new Error(`${t}: copied ${n} of ${rows.length} rows`);
      log(`${t}: ${rows.length} rows`);
      total += rows.length;
    }
    await dst.query('COMMIT');
    log(`Done: ${total} rows copied into the new database.`);
  } catch (e) {
    await dst.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await src.end();
    await dst.end();
  }
}

// JSON objects need to be sent as text; everything else (dates, arrays, buffers) pg handles itself.
const prep = (v) => (v !== null && typeof v === 'object' && !(v instanceof Date) && !Array.isArray(v) && !Buffer.isBuffer(v) ? JSON.stringify(v) : v);

main().catch((e) => { console.error('[copy-db] FAILED:', e.message); process.exit(1); });
