import { useState } from 'react'
import { BankCard } from '../components/BankCard'
import { IconDots, IconPlus } from '../components/icons'
import { currentInvoice, invoiceTxs, useStore } from '../data/store'
import { formatBRL } from '../lib/split'

/** Pilha de cartões. Toque seleciona (expande); toque de novo abre a fatura. */
export function Cards({ onOpen, onAdd, onNewCard }: {
  onOpen: (id: string) => void
  onAdd: (accountId: string) => void
  onNewCard: () => void
}) {
  const { state } = useStore()
  const cards = state.accounts.filter((a) => a.kind === 'credit_card')
  const [selected, setSelected] = useState<string | null>(null)
  const card = cards.find((c) => c.id === selected)

  if (card) {
    const spent = invoiceTxs(state.txs, card, currentInvoice(card)).reduce((s, t) => s + t.totalCents, 0)
    const pct = card.limitCents ? spent / card.limitCents : 0
    const others = cards.filter((c) => c.id !== card.id)

    return (
      <div className="screen cards-screen">
        <BankCard account={card} onClick={() => onOpen(card.id)}>
          <button className="card-menu" onClick={(e) => { e.stopPropagation(); onOpen(card.id) }} aria-label="Abrir fatura">
            <IconDots vertical />
          </button>
          <div className="card-partial">
            <span>Fatura atual</span>
            <b>{formatBRL(spent)}</b>
          </div>
          {!!card.limitCents && <div className="progress"><i style={{ width: `${Math.min(100, pct * 100)}%` }} /></div>}
          <div className="card-foot">
            <span>{card.limitCents ? `${(pct * 100).toFixed(0)}% de ${formatBRL(card.limitCents)}` : `fecha dia ${card.closingDay}`}</span>
            <button className="link-light" onClick={(e) => { e.stopPropagation(); onAdd(card.id) }}>Adicionar despesa</button>
          </div>
        </BankCard>

        <div className="cards-bottom">
          {others.map((c) => <BankCard key={c.id} account={c} compact onClick={() => setSelected(c.id)} />)}
        </div>
        <button className="backdrop-btn" onClick={() => setSelected(null)} aria-label="Ver todos" />
      </div>
    )
  }

  return (
    <div className="screen cards-screen">
      <div className="card-stack">
        {cards.map((c) => <BankCard key={c.id} account={c} onClick={() => setSelected(c.id)} />)}
      </div>
      <button className="add-card" onClick={onNewCard}><IconPlus size={18} /> Novo cartão</button>
    </div>
  )
}
