import { useState } from 'react'
import { IconChevron } from '../components/icons'
import { TxList } from '../components/TxList'
import { addMonths, monthLabel, todayIso, useStore } from '../data/store'
import { formatBRL } from '../lib/split'

/** Extrato: todos os lançamentos do mês, com filtro por conta/cartão. */
export function Transactions({ accountId, onAccountChange }: {
  accountId: string | null
  onAccountChange: (id: string | null) => void
}) {
  const { state } = useStore()
  const [month, setMonth] = useState(todayIso().slice(0, 7))

  const txs = state.txs.filter((t) => t.date.slice(0, 7) === month && (!accountId || t.accountId === accountId))
  const income = txs.filter((t) => t.kind === 'income').reduce((s, t) => s + t.totalCents, 0)
  const expense = txs.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.totalCents, 0)

  return (
    <div className="screen">
      <h1 className="screen-title">Lançamentos</h1>

      <div className="month-nav">
        <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><IconChevron dir="left" /></button>
        <span>{monthLabel(month)}</span>
        <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês"><IconChevron /></button>
      </div>

      <div className="chips scroll">
        <button className={`chip ${!accountId ? 'on' : ''}`} onClick={() => onAccountChange(null)}>Todas</button>
        {state.accounts.map((a) => (
          <button key={a.id} className={`chip ${accountId === a.id ? 'on' : ''}`} onClick={() => onAccountChange(a.id)}>
            <i className="swatch" style={{ background: a.color }} />
            {a.name}{a.kind === 'credit_card' ? ' · cartão' : ''}
          </button>
        ))}
      </div>

      <div className="month-totals">
        <div><span>Receitas</span><b className="money-green">{formatBRL(income)}</b></div>
        <div><span>Despesas</span><b className="money-red">{formatBRL(expense)}</b></div>
        <div><span>Saldo do mês</span><b>{formatBRL(income - expense)}</b></div>
      </div>

      <TxList txs={txs} showAccount={!accountId} signed empty={`Nenhum lançamento em ${monthLabel(month).toLowerCase()}.`} />
    </div>
  )
}
