import { useState } from 'react'
import { BankCard } from '../components/BankCard'
import { Sheet } from '../components/Sheet'
import { ACCOUNT_COLORS, useStore } from '../data/store'
import type { Network } from '../lib/api'
import { parseBRL } from '../lib/split'

/** Cadastro de conta corrente/carteira ou cartão de crédito. */
export function AccountForm({ open, onClose, kind: initialKind }: {
  open: boolean
  onClose: () => void
  kind: 'checking' | 'credit_card'
}) {
  const { addAccount } = useStore()
  const [kind, setKind] = useState(initialKind)
  const [name, setName] = useState('')
  const [color, setColor] = useState(ACCOUNT_COLORS[0])
  const [network, setNetwork] = useState<Network>('mastercard')
  const [limit, setLimit] = useState('')
  const [balance, setBalance] = useState('')
  const [closingDay, setClosingDay] = useState('5')
  const [dueDay, setDueDay] = useState('12')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [lastKind, setLastKind] = useState(initialKind)
  if (initialKind !== lastKind) { setLastKind(initialKind); setKind(initialKind) }

  async function save() {
    setError('')
    if (!name.trim()) return setError('Dê um nome')
    setBusy(true)
    try {
      if (kind === 'credit_card') {
        const cd = Number(closingDay), dd = Number(dueDay)
        if (!(cd >= 1 && cd <= 31 && dd >= 1 && dd <= 31)) throw new Error('Dias de fechamento/vencimento entre 1 e 31')
        await addAccount({ kind, name: name.trim(), color, network, limitCents: limit ? parseBRL(limit) : 0, closingDay: cd, dueDay: dd })
      } else {
        await addAccount({ kind, name: name.trim(), color, initialBalanceCents: balance ? parseBRL(balance) : 0 })
      }
      setName(''); setLimit(''); setBalance('')
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="entry">
        <div className="seg wide neutral">
          <button className={kind === 'checking' ? 'on' : ''} onClick={() => setKind('checking')}>Conta</button>
          <button className={kind === 'credit_card' ? 'on' : ''} onClick={() => setKind('credit_card')}>Cartão de crédito</button>
        </div>

        {kind === 'credit_card' && (
          <BankCard account={{ id: 'preview', name: name || 'Nome do cartão', kind, color, network }} />
        )}

        <input placeholder={kind === 'credit_card' ? 'Nome (ex.: Nubank)' : 'Nome (ex.: Santander)'} value={name} onChange={(e) => setName(e.target.value)} />

        <span className="field-label">Cor</span>
        <div className="chips">
          {ACCOUNT_COLORS.map((c) => (
            <button key={c} className={`color-dot ${color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
          ))}
        </div>

        {kind === 'credit_card' ? (
          <>
            <span className="field-label">Bandeira</span>
            <div className="chips">
              {(['mastercard', 'visa', 'elo', 'amex', 'other'] as Network[]).map((n) => (
                <button key={n} className={`chip ${network === n ? 'on' : ''}`} onClick={() => setNetwork(n)}>
                  {n === 'other' ? 'Outra' : n[0].toUpperCase() + n.slice(1)}
                </button>
              ))}
            </div>
            <label className="field-label">Limite<input inputMode="decimal" placeholder="R$ 0,00" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>
            <div className="row">
              <label className="field-label">Dia do fechamento<input inputMode="numeric" value={closingDay} onChange={(e) => setClosingDay(e.target.value)} /></label>
              <label className="field-label">Dia do vencimento<input inputMode="numeric" value={dueDay} onChange={(e) => setDueDay(e.target.value)} /></label>
            </div>
            <p className="hint">Compras a partir do dia do fechamento entram na fatura seguinte.</p>
          </>
        ) : (
          <label className="field-label">Saldo atual<input inputMode="decimal" placeholder="R$ 0,00" value={balance} onChange={(e) => setBalance(e.target.value)} /></label>
        )}

        {error && <p className="error">{error}</p>}
        <button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </Sheet>
  )
}
