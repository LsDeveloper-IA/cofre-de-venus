import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import { auth, googleEnabled } from './auth.js'
import { asUser, pool } from './db.js'

type Vars = { userId: string }
const app = new Hono<{ Variables: Vars }>().basePath('/api')

// ---------------------------------------------------------------------
// Públicos
// ---------------------------------------------------------------------
app.get('/health', async (c) => {
  await pool.query('select 1')
  return c.json({ ok: true })
})

app.get('/config', (c) => c.json({ google: googleEnabled }))

app.on(['GET', 'POST'], '/auth/*', (c) => auth.handler(c.req.raw))

/** Extrato compartilhado por link (só os itens em aberto daquela pessoa). */
app.get('/share/:token', async (c) => {
  const { rows } = await pool.query('select * from get_shared_statement($1)', [c.req.param('token')])
  if (!rows.length) throw new HTTPException(404, { message: 'Link inválido, expirado ou sem pendências' })
  return c.json({
    ownerName: rows[0].owner_name,
    pixKey: rows[0].owner_pix,
    personName: rows[0].person_name,
    items: rows.map((r) => ({ date: iso(r.occurred_on), description: r.description, amountCents: Number(r.amount_cents) })),
  })
})

// ---------------------------------------------------------------------
// Autenticados
// ---------------------------------------------------------------------
const priv = new Hono<{ Variables: Vars }>()
priv.use(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!session) throw new HTTPException(401, { message: 'Não autenticado' })
  c.set('userId', session.user.id)
  await next()
})

/** Tudo que o app precisa para abrir (uso pessoal → volume pequeno). */
priv.get('/bootstrap', (c) =>
  asUser(c.get('userId'), async (db) => {
    const [profile, accounts, categories, people, txs, splits] = await Promise.all([
      db.query('select name, pix_key from profiles limit 1'),
      db.query('select * from accounts where not archived order by created_at'),
      db.query('select * from categories order by name'),
      db.query('select * from people where not archived order by name'),
      db.query("select * from transactions where occurred_on > current_date - interval '18 months' order by occurred_on desc, created_at desc"),
      db.query(`select s.* from transaction_splits s join transactions t on t.id = s.transaction_id
                 where t.occurred_on > current_date - interval '18 months' or s.settled_at is null`),
    ])
    const byTx = new Map<string, unknown[]>()
    for (const s of splits.rows)
      (byTx.get(s.transaction_id) ?? byTx.set(s.transaction_id, []).get(s.transaction_id)!).push({
        id: s.id,
        personId: s.person_id,
        amountCents: Number(s.amount_cents),
        settled: !!s.settled_at,
      })
    return c.json({
      userName: profile.rows[0]?.name ?? '',
      pixKey: profile.rows[0]?.pix_key ?? '',
      accounts: accounts.rows.map(toAccount),
      categories: categories.rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, icon: r.icon })),
      people: people.rows.map((r) => ({ id: r.id, name: r.name, phone: r.phone })),
      txs: txs.rows.map((t) => ({
        id: t.id,
        accountId: t.account_id,
        kind: t.kind,
        description: t.description,
        categoryId: t.category_id,
        totalCents: Number(t.total_cents),
        date: iso(t.occurred_on),
        shares: byTx.get(t.id) ?? [],
      })),
    })
  }),
)

const profileSchema = z.object({ name: z.string().trim().min(1).max(80).optional(), pixKey: z.string().trim().max(140).optional() })
priv.patch('/profile', async (c) => {
  const b = profileSchema.parse(await c.req.json())
  await asUser(c.get('userId'), (db) =>
    db.query('update profiles set name = coalesce($1, name), pix_key = coalesce($2, pix_key)', [b.name ?? null, b.pixKey ?? null]),
  )
  return c.json({ ok: true })
})

const accountSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('checking'),
    name: z.string().trim().min(1).max(60),
    color: z.string().max(20),
    initialBalanceCents: z.number().int().default(0),
  }),
  z.object({
    kind: z.literal('credit_card'),
    name: z.string().trim().min(1).max(60),
    color: z.string().max(20),
    network: z.enum(['visa', 'mastercard', 'elo', 'amex', 'other']),
    limitCents: z.number().int().min(0),
    closingDay: z.number().int().min(1).max(31),
    dueDay: z.number().int().min(1).max(31),
  }),
])
priv.post('/accounts', async (c) => {
  const b = accountSchema.parse(await c.req.json())
  const row = await asUser(c.get('userId'), async (db) =>
    (await db.query(
      `insert into accounts (name, kind, color, initial_balance_cents, network, limit_cents, closing_day, due_day)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
      b.kind === 'checking'
        ? [b.name, b.kind, b.color, b.initialBalanceCents, null, null, null, null]
        : [b.name, b.kind, b.color, 0, b.network, b.limitCents, b.closingDay, b.dueDay],
    )).rows[0],
  )
  return c.json(toAccount(row), 201)
})

priv.delete('/accounts/:id', async (c) => {
  // arquiva (lançamentos antigos continuam apontando para ela)
  await asUser(c.get('userId'), (db) => db.query('update accounts set archived = true where id = $1', [c.req.param('id')]))
  return c.json({ ok: true })
})

priv.post('/people', async (c) => {
  const b = z.object({ name: z.string().trim().min(1).max(60), phone: z.string().max(30).optional() }).parse(await c.req.json())
  const row = await asUser(c.get('userId'), async (db) =>
    (await db.query(
      `insert into people (name, phone) values ($1, $2)
       on conflict (user_id, name) do update set archived = false returning *`,
      [b.name, b.phone ?? null],
    )).rows[0],
  )
  return c.json({ id: row.id, name: row.name, phone: row.phone }, 201)
})

const txSchema = z.object({
  accountId: z.uuid(),
  categoryId: z.uuid().nullable().optional(),
  kind: z.enum(['expense', 'income']),
  description: z.string().trim().min(1).max(120),
  totalCents: z.number().int().positive(),
  date: z.iso.date(),
  shares: z.array(z.object({ personId: z.uuid().nullable(), amountCents: z.number().int().positive() })).min(1),
})
priv.post('/transactions', async (c) => {
  const b = txSchema.parse(await c.req.json())
  const id = await asUser(c.get('userId'), async (db) =>
    (await db.query('select create_transaction($1,$2,$3,$4,$5,$6,$7) as id', [
      b.accountId, b.description, b.totalCents, b.date,
      JSON.stringify(b.shares.map((s) => ({ person_id: s.personId, amount_cents: s.amountCents }))),
      b.categoryId ?? null, b.kind,
    ])).rows[0].id,
  )
  return c.json({ id }, 201)
})

priv.patch('/transactions/:id', async (c) => {
  const b = txSchema.parse(await c.req.json())
  await asUser(c.get('userId'), (db) =>
    db.query('select update_transaction($1,$2,$3,$4,$5,$6,$7,$8)', [
      c.req.param('id'), b.accountId, b.description, b.totalCents, b.date,
      JSON.stringify(b.shares.map((s) => ({ person_id: s.personId, amount_cents: s.amountCents }))),
      b.categoryId ?? null, b.kind,
    ]),
  )
  return c.json({ ok: true })
})

priv.delete('/transactions/:id', async (c) => {
  await asUser(c.get('userId'), (db) => db.query('delete from transactions where id = $1', [c.req.param('id')]))
  return c.json({ ok: true })
})

priv.post('/people/:id/settle', async (c) => {
  const n = await asUser(c.get('userId'), async (db) =>
    (await db.query('update transaction_splits set settled_at = now() where person_id = $1 and settled_at is null', [c.req.param('id')])).rowCount,
  )
  return c.json({ settled: n })
})

priv.post('/people/:id/share-link', async (c) => {
  const token = await asUser(c.get('userId'), async (db) =>
    (await db.query('insert into share_links (person_id) values ($1) returning token', [c.req.param('id')])).rows[0].token,
  )
  return c.json({ token }, 201)
})

app.route('/', priv)

// ---------------------------------------------------------------------
// Erros
// ---------------------------------------------------------------------
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status)
  if (err instanceof z.ZodError) return c.json({ error: 'Dados inválidos', issues: err.issues }, 400)
  const pgErr = err as { code?: string; message: string }
  if (pgErr.code === 'P0002') return c.json({ error: 'Lançamento não encontrado' }, 404)
  if (pgErr.code === '23503') return c.json({ error: 'Conta, categoria ou pessoa não encontrada' }, 400)
  if (pgErr.code === '23505') return c.json({ error: 'Registro duplicado' }, 409)
  if (pgErr.code === '23514' || pgErr.code === '22P02') return c.json({ error: pgErr.message }, 400)
  console.error(err)
  return c.json({ error: 'Erro interno' }, 500)
})

function toAccount(r: Record<string, any>) {
  return {
    id: r.id, name: r.name, kind: r.kind, color: r.color,
    initialBalanceCents: Number(r.initial_balance_cents ?? 0),
    network: r.network ?? undefined,
    limitCents: r.limit_cents == null ? undefined : Number(r.limit_cents),
    closingDay: r.closing_day ?? undefined,
    dueDay: r.due_day ?? undefined,
  }
}
function iso(d: Date | string) {
  if (typeof d === 'string') return d.slice(0, 10)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const port = Number(process.env.PORT ?? 3000)
serve({ fetch: app.fetch, port }, () => console.log(`[api] ouvindo na porta ${port}`))
