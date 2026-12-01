import { IconSplit } from './icons'
import { myShare, useStore, type Tx } from '../data/store'
import { formatBRL } from '../lib/split'

/** Lista de lançamentos agrupada por dia (usada no extrato e na fatura). */
export function TxList({ txs, showAccount = false, signed = false, empty }: {
  txs: Tx[]
  showAccount?: boolean
  signed?: boolean // mostra − / + e cor por tipo (extrato)
  empty: string
}) {
  const { state, deleteTx } = useStore()
  const icon = (id: string | null) => state.categories.find((c) => c.id === id)?.icon ?? '📦'
  const accName = (id: string) => state.accounts.find((a) => a.id === id)?.name ?? ''

  const sorted = [...txs].sort((a, b) => b.date.localeCompare(a.date))
  const groups = sorted.reduce<Record<string, Tx[]>>((g, t) => ((g[t.date] ??= []).push(t), g), {})

  if (!sorted.length) return <p className="empty">{empty}</p>

  return (
    <>
      {Object.entries(groups).map(([date, items]) => (
        <section key={date} className="tx-group">
          <h3>{dayLabel(date)}</h3>
          {items.map((t) => {
            const meta = [
              showAccount && accName(t.accountId),
              t.shares.length > 1 && `dividido em ${t.shares.length} · sua parte ${formatBRL(myShare(t))}`,
            ].filter(Boolean)
            return (
              <div className="tx" key={t.id}>
                <span className="tx-icon">{icon(t.categoryId)}</span>
                <div className="tx-main">
                  <span className="tx-desc">{t.description}</span>
                  {meta.length > 0 && (
                    <small className={t.shares.length > 1 ? 'split' : ''}>
                      {t.shares.length > 1 && <IconSplit />} {meta.join(' · ')}
                    </small>
                  )}
                </div>
                <b className={signed ? (t.kind === 'income' ? 'money-green' : 'money-red') : ''}>
                  {signed ? (t.kind === 'income' ? '+ ' : '− ') : ''}{formatBRL(t.totalCents)}
                </b>
                <button
                  className="tx-del" aria-label={`Excluir ${t.description}`}
                  onClick={() => { if (confirm(`Excluir "${t.description}"?`)) deleteTx(t.id) }}
                >×</button>
              </div>
            )
          })}
        </section>
      ))}
    </>
  )
}

function dayLabel(date: string) {
  const d = new Date(date + 'T12:00')
  const today = new Date(); today.setHours(12, 0, 0, 0)
  const diff = Math.round((today.getTime() - d.getTime()) / 86400000)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Ontem'
  const s = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
  return s[0].toUpperCase() + s.slice(1)
}
