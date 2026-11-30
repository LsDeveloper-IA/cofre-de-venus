import pg from 'pg'

// date (yyyy-mm-dd) como string, sem conversão de fuso
pg.types.setTypeParser(1082, (v) => v)

// Usuário de runtime SEM bypass de RLS (criado pelo migrate).
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 })

/**
 * Executa `fn` numa transação com o usuário logado definido para o RLS.
 * As policies usam auth.uid(), que lê 'app.user_id'.
 */
export async function asUser<T>(userId: string, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  try {
    await c.query('begin')
    await c.query("select set_config('app.user_id', $1, true)", [userId])
    const out = await fn(c)
    await c.query('commit')
    return out
  } catch (e) {
    await c.query('rollback').catch(() => {})
    throw e
  } finally {
    c.release()
  }
}
