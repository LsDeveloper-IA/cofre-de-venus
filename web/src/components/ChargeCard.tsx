import { forwardRef } from 'react'
import { chargeTotal, fmtDate, type Charge } from '../lib/shareCharge'
import { formatBRL } from '../lib/split'
import { StarMark } from './Logo'
import './ChargeCard.css'

/** Card que vira a imagem enviada no WhatsApp. Estilo fixo (não depende do tema). */
export const ChargeCard = forwardRef<HTMLDivElement, { charge: Charge }>(({ charge }, ref) => (
  <div ref={ref} className="charge-card">
    <header>
      <span className="charge-eyebrow">Resumo de despesas</span>
      <h2>{charge.personName}</h2>
      <span className="charge-from">de {charge.ownerName}</span>
    </header>

    <ul>
      {charge.items.map((i, idx) => (
        <li key={idx}>
          <span className="charge-date">{fmtDate(i.date)}</span>
          <span className="charge-desc">{i.description}</span>
          <span className="charge-amount">{formatBRL(i.amountCents)}</span>
        </li>
      ))}
    </ul>

    <footer>
      <div className="charge-total">
        <span>Total</span>
        <strong>{formatBRL(chargeTotal(charge))}</strong>
      </div>
      {charge.pixKey && (
        <div className="charge-pix">
          Pix <b>{charge.pixKey}</b>
        </div>
      )}
      <div className="charge-brand"><StarMark color="#c9a54e" spark="#e6c36a" /> Cofre de Vênus</div>
    </footer>
  </div>
))
ChargeCard.displayName = 'ChargeCard'
