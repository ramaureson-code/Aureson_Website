// Applies supabase/migrations/*.sql to a Supabase database, in order, once each.
//
//   npm run db:migrate                  apply every file not applied yet
//   npm run db:migrate -- --status      list applied and pending files, change nothing
//
// The connection string comes from DATABASE_URL (Supabase -> Connect -> Direct connection, or the Session pooler if
// your network has no IPv6). Put it in your shell, or in .env (git-ignored), never in a committed file. A password
// containing @ : / ? # must be URL-encoded, e.g. @ -> %40.
//
// Each file runs in its own transaction, so a failing file leaves nothing half-applied, and the run stops there.
// Applied files are recorded in supabase_migrations.schema_migrations, the table the Supabase CLI uses, so
// `supabase migration list` / `db push` agree with this script.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';

const DIR = 'supabase/migrations';
const statusOnly = process.argv.includes('--status');
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Example (PowerShell):  $env:DATABASE_URL = "postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres"');
  process.exit(1);
}
try { new URL(url); } catch {
  console.error('DATABASE_URL is not a valid URL. If the password contains @ : / ? or #, URL-encode it (for example @ becomes %40).');
  process.exit(1);
}

const files = readdirSync(DIR).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
// Supabase's certificate is signed by Supabase's own CA; the connection is still encrypted.
const db = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });

try {
  await db.connect();
} catch (e) {
  console.error(`Could not connect: ${e.message}`);
  if (/ENOTFOUND|ENETUNREACH|EHOSTUNREACH/.test(String(e.code || e.message))) console.error('The direct connection needs IPv6. Use the Session pooler string from Supabase -> Connect instead.');
  process.exit(1);
}

const history = await db.query(`select to_regclass('supabase_migrations.schema_migrations') is not null as present`);
const applied = new Set(history.rows[0].present ? (await db.query('select version from supabase_migrations.schema_migrations')).rows.map((r) => r.version) : []);
const pending = files.filter((f) => !applied.has(f.split('_')[0]));

for (const f of files) console.log(`${applied.has(f.split('_')[0]) ? 'applied' : 'PENDING'}  ${f}`);
if (statusOnly || pending.length === 0) {
  console.log(pending.length ? `\n${pending.length} pending. Run without --status to apply.` : '\nUp to date.');
  await db.end();
  process.exit(0);
}

await db.query(`create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text not null primary key, statements text[], name text);`);
for (const f of pending) {
  const [, version, name] = /^(\d+)_(.+)\.sql$/.exec(f);
  const sql = readFileSync(join(DIR, f), 'utf8');
  try {
    await db.query('begin');
    await db.query(sql);
    await db.query('insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)', [version, name, [sql]]);
    await db.query('commit');
    console.log(`applied  ${f}`);
  } catch (e) {
    await db.query('rollback').catch(() => {});
    console.error(`FAILED   ${f}: ${e.message}${e.position ? ` (at character ${e.position})` : ''}\nNothing from this file was applied. Fix it and run again.`);
    await db.end();
    process.exit(1);
  }
}
await db.end();
console.log('\nUp to date.');
