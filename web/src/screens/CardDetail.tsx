import { useState } from 'react'
import { IconChevron, IconDots, IconSplit } from '../components/icons'
import { addMonths, currentInvoice, invoiceTxs, monthLabel, myShare, useStore } from '../data/store'
import { formatBRL } from '../lib/split'

export function CardDetail({ accountId, onBack }: { accountId: string; onBack: () => void }) {
  const { state, deleteTx } = useStore()
  const card = state.accounts.find((a) => a.id === accountId)
  const [month, setMonth] = useState(() => (card ? currentInvoice(card) : ''))
  if (!card) return null

  const icon = (id: string | null) => state.categories.find((c) => c.id === id)?.icon ?? '📦'
  const txs = invoiceTxs(state.txs, card, month).sort((a, b) => b.date.localeCompare(a.date))
  const total = txs.reduce((s, t) => s + t.totalCents, 0)
  const mine = txs.reduce((s, t) => s + myShare(t), 0)
  const [y, m] = month.split('-').map(Number)
  const due = `${String(card.dueDay).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`
  const isOpen = month >= currentInvoice(card)

  const groups = txs.reduce<Record<string, typeof txs>>((g, t) => ((g[t.date] ??= []).push(t), g), {})

  return (
    <div className="screen detail">
      <header className="detail-head">
        <button className="icon-btn" onClick={onBack} aria-label="Voltar"><IconChevron dir="left" /></button>
        <span className="pill" style={{ background: card.color }}>{card.name}</span>
        <button className="icon-btn" aria-label="Mais"><IconDots /></button>
      </header>

      <div className="month-nav">
        <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mês anterior"><IconChevron dir="left" /></button>
        <span>{monthLabel(month)}</span>
        <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Próximo mês"><IconChevron /></button>
      </div>

      <div className="invoice-summary">
        <span className="muted-sm">{isOpen ? 'Fatura aberta' : 'Fatura fechada'} · vence {due}</span>
        <strong>{formatBRL(total)}</strong>
        {mine !== total && (
          <div className="invoice-split">
            <span>Sua parte <b>{formatBRL(mine)}</b></span>
            <span>A receber <b className="money-orange">{formatBRL(total - mine)}</b></span>
          </div>
        )}
      </div>

      {txs.length === 0 && <p className="empty">Nenhuma despesa nesta fatura.</p>}

      {Object.entries(groups).map(([date, items]) => (
        <section key={date} className="tx-group">
          <h3>{new Date(date + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
          {items.map((t) => (
            <div className="tx" key={t.id}>
              <span className="tx-icon">{icon(t.categoryId)}</span>
              <div className="tx-main">
                <span>{t.description}</span>
                {t.shares.length > 1 && (
                  <small><IconSplit /> dividido em {t.shares.length} · sua parte {formatBRL(myShare(t))}</small>
                )}
              </div>
              <b>{formatBRL(t.totalCents)}</b>
              <button
                className="tx-del" aria-label="Excluir"
                onClick={() => { if (confirm(`Excluir "${t.description}"?`)) deleteTx(t.id) }}
              >×</button>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}
