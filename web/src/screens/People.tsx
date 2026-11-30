import { useRef, useState } from 'react'
import { ChargeCard } from '../components/ChargeCard'
import { Sheet } from '../components/Sheet'
import { openBalances, useStore } from '../data/store'
import { api } from '../lib/api'
import { chargeText, shareCharge, type Charge } from '../lib/shareCharge'
import { formatBRL } from '../lib/split'

/** Quem me deve + cobrar (imagem ou link) + marcar como recebido. */
export function People() {
  const { state, settlePerson } = useStore()
  const balances = openBalances(state)
  const total = balances.reduce((s, b) => s + b.cents, 0)
  const [chargeId, setChargeId] = useState<string | null>(null)
  const [linkMsg, setLinkMsg] = useState('')
  const cardRef = useRef<HTMLDivElement>(null)

  const current = balances.find((b) => b.person.id === chargeId)
  const charge: Charge | null = current
    ? {
        ownerName: state.userName,
        pixKey: state.pixKey,
        personName: current.person.name,
        items: current.items.map((i) => ({ date: i.tx.date, description: i.tx.description, amountCents: i.cents })),
      }
    : null

  async function sendLink() {
    if (!current || !charge) return
    const { token } = await api.shareLink(current.person.id)
    const url = `${location.origin}/c/${token}`
    const text = `${chargeText(charge)}\n\nDetalhes: ${url}`
    if (navigator.share) {
      await navigator.share({ text }).catch(() => {})
    } else {
      await navigator.clipboard?.writeText(text)
      setLinkMsg('Mensagem com o link copiada ✓')
    }
  }

  return (
    <div className="screen">
      <h1 className="screen-title">A receber</h1>
      <div className="balance">
        <strong className="money-orange">{formatBRL(total)}</strong>
        <span>{balances.length} {balances.length === 1 ? 'pessoa' : 'pessoas'}</span>
      </div>

      {balances.length === 0 && <p className="empty">Ninguém te deve nada. 🎉</p>}

      <div className="people-list">
        {balances.map((b) => (
          <div className="tile person" key={b.person.id}>
            <span className="avatar lg">{b.person.name[0]}</span>
            <div className="person-main">
              <b>{b.person.name}</b>
              <small>{b.items.length} {b.items.length === 1 ? 'item' : 'itens'}</small>
            </div>
            <b className="money-orange">{formatBRL(b.cents)}</b>
            <button className="btn-small" onClick={() => { setLinkMsg(''); setChargeId(b.person.id) }}>Cobrar</button>
          </div>
        ))}
      </div>

      <Sheet open={!!charge} onClose={() => setChargeId(null)}>
        {charge && (
          <div className="charge-sheet">
            <ChargeCard ref={cardRef} charge={charge} />
            <button className="btn-primary" onClick={() => cardRef.current && shareCharge(cardRef.current, charge)}>
              Enviar imagem
            </button>
            <button className="btn-ghost" onClick={sendLink}>Enviar link</button>
            {linkMsg && <p className="hint">{linkMsg}</p>}
            <button
              className="btn-ghost"
              onClick={async () => { await settlePerson(chargeId!); setChargeId(null) }}
            >
              Já recebi tudo
            </button>
          </div>
        )}
      </Sheet>
    </div>
  )
}
