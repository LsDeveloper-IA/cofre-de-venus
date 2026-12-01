import { useState } from 'react'
import { Donut } from '../components/Donut'
import { TxList } from '../components/TxList'
import { IconBell, IconChevron, IconIn, IconOut, IconPlus } from '../components/icons'
import { accountBalance, openBalances, todayIso, useStore, type Tx } from '../data/store'
import { formatBRL } from '../lib/split'

type Period = 'hoje' | 'mes'

export function Home({ go, onOpenAccount, onSettings, onAddAccount }: {
  go: (tab: 'cards' | 'people' | 'txs') => void
  onOpenAccount: (accountId: string) => void
  onSettings: () => void
  onAddAccount: (kind: 'checking' | 'credit_card') => void
}) {
  const { state } = useStore()
  const [period, setPeriod] = useState<Period>('mes')

  const checking = state.accounts.filter((a) => a.kind === 'checking')
  const cards = state.accounts.filter((a) => a.kind === 'credit_card')
  const total = checking.reduce((s, a) => s + accountBalance(state, a), 0)

  const today = todayIso()
  const inPeriod = (t: Tx) => (period === 'hoje' ? t.date === today : t.date.slice(0, 7) === today.slice(0, 7))
  const income = state.txs.filter((t) => t.kind === 'income' && inPeriod(t)).reduce((s, t) => s + t.totalCents, 0)
  const expenses = state.txs.filter((t) => t.kind === 'expense' && inPeriod(t)).reduce((s, t) => s + t.totalCents, 0)

  // Despesas no cartão no período, e quanto isso representa do total de despesas
  const cardIds = new Set(cards.map((c) => c.id))
  const cardSpend = state.txs
    .filter((t) => t.kind === 'expense' && cardIds.has(t.accountId) && inPeriod(t))
    .reduce((s, t) => s + t.totalCents, 0)

  const owed = openBalances(state)
  const owedTotal = owed.reduce((s, o) => s + o.cents, 0)
  const firstName = state.userName.split(' ')[0]
  const recent = [...state.txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)

  return (
    <div className="screen">
      <header className="home-head">
        <button onClick={onSettings} className="greeting">Bem-vindo, <b className="accent">{firstName}!</b></button>
        <button className="icon-btn" aria-label="Configurações" onClick={onSettings}><IconBell /></button>
      </header>

      <div className="balance">
        <strong className="money-green">{formatBRL(total)}</strong>
        <span>saldo atual em contas</span>
      </div>

      <div className="accounts-row">
        {checking.map((a) => (
          <button className="tile account-tile" key={a.id} onClick={() => onOpenAccount(a.id)}>
            <div className="tile-top"><span>{a.name}</span><IconChevron size={14} /></div>
            <b className="money-green">{formatBRL(accountBalance(state, a))}</b>
          </button>
        ))}
        <button className="tile account-tile add-tile" onClick={() => onAddAccount('checking')}>
          <IconPlus size={18} /><span>Conta</span>
        </button>
      </div>

      {state.accounts.length === 0 && (
        <div className="tile onboarding">
          <b>Comece cadastrando seus cartões</b>
          <span className="muted-sm">Com eles cadastrados, é só tocar no + para lançar uma despesa e dividir com quem estava junto.</span>
          <button className="btn-primary" onClick={() => onAddAccount('credit_card')}>Adicionar cartão</button>
        </div>
      )}

      <div className="section-head">
        <span>Receitas / Despesas / Cartões</span>
        <div className="seg">
          <button className={period === 'hoje' ? 'on' : ''} onClick={() => setPeriod('hoje')}>hoje</button>
          <button className={period === 'mes' ? 'on' : ''} onClick={() => setPeriod('mes')}>mês</button>
        </div>
      </div>

      <div className="grid-2">
        <button className="tile donut-tile" onClick={() => go('cards')}>
          <Donut value={expenses ? cardSpend / expenses : 0} />
          <span className="muted-sm">Total de despesas<br />em cartões</span>
          <b className="money-red">{formatBRL(cardSpend)}</b>
        </button>
        <div className="stack-2">
          <button className="tile income-tile" onClick={() => go('txs')}>
            <IconIn />
            <span>Receitas</span>
            <b>{formatBRL(income)}</b>
          </button>
          <button className="tile expense-tile" onClick={() => go('txs')}>
            <IconOut />
            <span>Despesas</span>
            <b>{formatBRL(expenses)}</b>
          </button>
        </div>
      </div>

      <button className="tile receivable" onClick={() => go('people')}>
        <div>
          <span className="muted-sm">A receber</span>
          <b className="money-orange">{formatBRL(owedTotal)}</b>
        </div>
        <div className="avatars">
          {owed.slice(0, 4).map((o) => <span key={o.person.id} className="avatar">{o.person.name[0]}</span>)}
          {owed.length > 4 && <span className="avatar more">+{owed.length - 4}</span>}
        </div>
        <IconChevron />
      </button>

      {recent.length > 0 && (
        <section className="recent">
          <div className="section-head">
            <span>Últimos lançamentos</span>
            <button className="link-sm" onClick={() => go('txs')}>Ver todos</button>
          </div>
          <TxList txs={recent} showAccount signed empty="" />
        </section>
      )}
    </div>
  )
}
