/** Cliente HTTP da API (mesma origem: o nginx repassa /api para o container da API). */
import type { Share } from './split'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

async function req<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    method: init?.method ?? (init?.json !== undefined ? 'POST' : 'GET'),
    credentials: 'include',
    headers: { ...(init?.json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...init?.headers },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  })
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data?.error ?? data?.message ?? 'Falha na comunicação')
  return data as T
}

// ---------------------------------------------------------------------
// Tipos (espelham o /bootstrap)
// ---------------------------------------------------------------------
export type Network = 'visa' | 'mastercard' | 'elo' | 'amex' | 'other'
export interface Account {
  id: string; name: string; kind: 'checking' | 'credit_card'; color: string
  initialBalanceCents?: number; network?: Network; limitCents?: number; closingDay?: number; dueDay?: number
}
export interface Category { id: string; name: string; kind: 'expense' | 'income'; icon: string | null }
export interface Person { id: string; name: string; phone?: string | null }
export interface TxShare extends Share { id?: string; settled?: boolean }
export interface Tx {
  id: string; accountId: string; kind: 'expense' | 'income'; description: string
  categoryId: string | null; totalCents: number; date: string; shares: TxShare[]
}
export interface Bootstrap {
  userName: string; pixKey: string
  accounts: Account[]; categories: Category[]; people: Person[]; txs: Tx[]
}
export type NewAccount =
  | { kind: 'checking'; name: string; color: string; initialBalanceCents: number }
  | { kind: 'credit_card'; name: string; color: string; network: Network; limitCents: number; closingDay: number; dueDay: number }

export interface SharedStatement {
  ownerName: string; pixKey: string | null; personName: string
  items: { date: string; description: string; amountCents: number }[]
}

// ---------------------------------------------------------------------
// Auth (endpoints do Better Auth)
// ---------------------------------------------------------------------
export const authApi = {
  session: () => req<{ user: { id: string; name: string; email: string } } | null>('/auth/get-session'),
  signIn: (email: string, password: string) => req('/auth/sign-in/email', { json: { email, password } }),
  signUp: (name: string, email: string, password: string) => req('/auth/sign-up/email', { json: { name, email, password } }),
  signOut: () => req('/auth/sign-out', { json: {} }),
  google: async () => {
    const r = await req<{ url: string }>('/auth/sign-in/social', { json: { provider: 'google', callbackURL: '/' } })
    window.location.href = r.url
  },
  config: () => req<{ google: boolean }>('/config'),
}

// ---------------------------------------------------------------------
// Dados
// ---------------------------------------------------------------------
export const api = {
  bootstrap: () => req<Bootstrap>('/bootstrap'),
  updateProfile: (p: { name?: string; pixKey?: string }) => req('/profile', { method: 'PATCH', json: p }),
  createAccount: (a: NewAccount) => req<Account>('/accounts', { json: a }),
  archiveAccount: (id: string) => req(`/accounts/${id}`, { method: 'DELETE' }),
  createPerson: (name: string) => req<Person>('/people', { json: { name } }),
  createTx: (t: Omit<Tx, 'id' | 'shares'> & { shares: Share[] }) => req<{ id: string }>('/transactions', { json: t }),
  updateTx: (id: string, t: Omit<Tx, 'id' | 'shares'> & { shares: Share[] }) => req(`/transactions/${id}`, { method: 'PATCH', json: t }),
  deleteTx: (id: string) => req(`/transactions/${id}`, { method: 'DELETE' }),
  settlePerson: (id: string) => req(`/people/${id}/settle`, { json: {} }),
  shareLink: (personId: string) => req<{ token: string }>(`/people/${personId}/share-link`, { json: {} }),
  shared: (token: string) => req<SharedStatement>(`/share/${encodeURIComponent(token)}`),
}
