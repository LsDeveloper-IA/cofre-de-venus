/**
 * Estado do app carregado da API (/bootstrap). As ações chamam a API e
 * recarregam — simples e sempre consistente com o banco.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, authApi, ApiError, type Account, type Bootstrap, type NewAccount, type Person, type Tx } from '../lib/api'
import type { Share } from '../lib/split'

export type { Account, Person, Tx } from '../lib/api'

type Status = 'loading' | 'anon' | 'ready'

interface Store {
  status: Status
  state: Bootstrap
  refresh: () => Promise<void>
  onLoggedIn: () => Promise<void>
  logout: () => Promise<void>
  addTx: (t: Omit<Tx, 'id' | 'shares'> & { shares: Share[] }) => Promise<void>
  editTx: (id: string, t: Omit<Tx, 'id' | 'shares'> & { shares: Share[] }) => Promise<void>
  deleteTx: (id: string) => Promise<void>
  addPerson: (name: string) => Promise<Person>
  settlePerson: (id: string) => Promise<void>
  addAccount: (a: NewAccount) => Promise<Account>
  updateProfile: (p: { name?: string; pixKey?: string }) => Promise<void>
}

const empty: Bootstrap = { userName: '', pixKey: '', accounts: [], categories: [], people: [], txs: [] }
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [state, setState] = useState<Bootstrap>(empty)

  const refresh = useCallback(async () => {
    try {
      setState(await api.bootstrap())
      setStatus('ready')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { setState(empty); setStatus('anon') }
      else throw e
    }
  }, [])

  useEffect(() => { refresh().catch(() => setStatus('anon')) }, [refresh])

  const value = useMemo<Store>(() => ({
    status, state, refresh,
    onLoggedIn: refresh,
    logout: async () => { await authApi.signOut(); setState(empty); setStatus('anon') },
    addTx: async (t) => { await api.createTx(t); await refresh() },
    editTx: async (id, t) => { await api.updateTx(id, t); await refresh() },
    deleteTx: async (id) => { await api.deleteTx(id); await refresh() },
    addPerson: async (name) => {
      const p = await api.createPerson(name)
      setState((s) => (s.people.some((x) => x.id === p.id) ? s : { ...s, people: [...s.people, p] }))
      return p
    },
    settlePerson: async (id) => { await api.settlePerson(id); await refresh() },
    addAccount: async (a) => { const acc = await api.createAccount(a); await refresh(); return acc },
    updateProfile: async (p) => { await api.updateProfile(p); await refresh() },
  }), [status, state, refresh])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider ausente')
  return c
}

// ---------------------------------------------------------------------
// Cálculos (espelham as views/triggers do banco)
// ---------------------------------------------------------------------
export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Mês da fatura 'yyyy-mm' — mesma regra do trigger SQL (dia >= fechamento → mês seguinte). */
export function invoiceMonth(date: string, closingDay: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  const closing = Math.min(closingDay, lastDay)
  const dt = d >= closing ? new Date(y, m, 1) : new Date(y, m - 1, 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`
}

export const currentInvoice = (acc: Account) => invoiceMonth(todayIso(), acc.closingDay ?? 1)

export function invoiceTxs(txs: Tx[], acc: Account, month: string) {
  return txs.filter((t) => t.accountId === acc.id && invoiceMonth(t.date, acc.closingDay ?? 1) === month)
}

export function accountBalance(s: Bootstrap, acc: Account) {
  return s.txs
    .filter((t) => t.accountId === acc.id)
    .reduce((bal, t) => bal + (t.kind === 'income' ? t.totalCents : -t.totalCents), acc.initialBalanceCents ?? 0)
}

export const myShare = (t: Tx) => t.shares.find((s) => s.personId === null)?.amountCents ?? 0

export function openBalances(s: Bootstrap) {
  const m = new Map<string, { person: Person; cents: number; items: { tx: Tx; cents: number }[] }>()
  for (const t of s.txs)
    for (const sh of t.shares) {
      if (!sh.personId || sh.settled) continue
      const person = s.people.find((p) => p.id === sh.personId)
      if (!person) continue
      const e = m.get(person.id) ?? { person, cents: 0, items: [] }
      e.cents += sh.amountCents
      e.items.push({ tx: t, cents: sh.amountCents })
      m.set(person.id, e)
    }
  return [...m.values()].sort((a, b) => b.cents - a.cents)
}

export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export function addMonths(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return y === new Date().getFullYear() ? MONTHS[m - 1] : `${MONTHS[m - 1]} ${y}`
}

export const ACCOUNT_COLORS = ['#5c2d72', '#d93022', '#f2c400', '#ec7000', '#0b6bd3', '#1a1a1a', '#2f7d5b', '#c2185b']

// Abre o formulário de edição de um lançamento (fornecido pelo App)
export const EditTxContext = createContext<(tx: Tx) => void>(() => {})
export const useEditTx = () => useContext(EditTxContext)
