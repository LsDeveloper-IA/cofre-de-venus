/**
 * Roda no start do container (antes do servidor):
 *  1. cria o role de runtime (sem superuser, sem BYPASSRLS) se não existir
 *  2. aplica db/migrations/*.sql em ordem, uma única vez cada
 *  3. garante os GRANTs do role de runtime
 *
 * Usa DATABASE_ADMIN_URL (dono das tabelas). A API em si conecta com
 * DATABASE_URL (role de runtime), então o RLS vale de verdade.
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import pg from 'pg'

const dir = process.env.MIGRATIONS_DIR ?? join(process.cwd(), '../db/migrations')
const runtimeUrl = new URL(process.env.DATABASE_URL!)
const role = decodeURIComponent(runtimeUrl.username)
const password = decodeURIComponent(runtimeUrl.password)

const admin = new pg.Client({ connectionString: process.env.DATABASE_ADMIN_URL })
await admin.connect()

try {
  // 1. role de runtime
  await admin.query(
    `do $$ begin
       if not exists (select 1 from pg_roles where rolname = ${lit(role)}) then
         execute format('create role %I login password %L nosuperuser nobypassrls', ${lit(role)}, ${lit(password)});
       else
         execute format('alter role %I with login password %L nosuperuser nobypassrls', ${lit(role)}, ${lit(password)});
       end if;
     end $$`,
  )

  // 2. migrations
  await admin.query(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`)
  const done = new Set((await admin.query<{ name: string }>('select name from schema_migrations')).rows.map((r) => r.name))
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()

  for (const f of files) {
    if (done.has(f)) continue
    const sql = await readFile(join(dir, f), 'utf8')
    console.log(`[migrate] aplicando ${f}`)
    await admin.query('begin')
    try {
      await admin.query(sql)
      await admin.query('insert into schema_migrations (name) values ($1)', [f])
      await admin.query('commit')
    } catch (e) {
      await admin.query('rollback')
      throw new Error(`Falha em ${f}: ${(e as Error).message}`)
    }
  }

  // 3. permissões (idempotente)
  const r = ident(role)
  await admin.query(`
    grant usage on schema public, auth to ${r};
    grant select, insert, update, delete on all tables in schema public to ${r};
    revoke all on schema_migrations from ${r};
    grant usage, select on all sequences in schema public to ${r};
    grant execute on all functions in schema public, auth to ${r};
  `)
  console.log('[migrate] ok')
} finally {
  await admin.end()
}

function lit(s: string) { return `'${s.replace(/'/g, "''")}'` }
function ident(s: string) { return `"${s.replace(/"/g, '""')}"` }
