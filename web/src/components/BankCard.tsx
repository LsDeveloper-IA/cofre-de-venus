import type { Account } from '../data/store'

/**
 * Cartão visual. A bandeira aparece como texto neutro — para usar os
 * logos oficiais, baixe os assets nas páginas de marca da Visa/Mastercard
 * e troque o <span className="network">.
 */
const NETWORK_LABEL: Record<string, string> = {
  visa: 'Visa', mastercard: 'Mastercard', elo: 'Elo', amex: 'Amex', other: 'Crédito',
}

export function BankCard({ account, children, onClick, compact }: {
  account: Account
  children?: React.ReactNode
  onClick?: () => void
  compact?: boolean
}) {
  return (
    <div
      className={`bank-card ${compact ? 'compact' : ''}`}
      style={{ background: account.color }}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
    >
      <div className="bank-card-head">
        <span className="chip-icon" aria-hidden />
        <strong>{account.name}</strong>
        <span className="network">{NETWORK_LABEL[account.network ?? 'other']}</span>
      </div>
      {children}
    </div>
  )
}
