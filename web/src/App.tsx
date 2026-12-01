import { useState } from 'react'
import { IconHome, IconList, IconPeople, IconPlus, IconWallet } from './components/icons'
import { StarMark } from './components/Logo'
import { EditTxContext, StoreProvider, useStore, type Tx } from './data/store'
import { AccountForm } from './screens/AccountForm'
import { CardDetail } from './screens/CardDetail'
import { Cards } from './screens/Cards'
import { Home } from './screens/Home'
import { Login } from './screens/Login'
import { NewEntry } from './screens/NewEntry'
import { People } from './screens/People'
import { Settings } from './screens/Settings'
import { Transactions } from './screens/Transactions'
import { SharedPage } from './screens/SharedPage'
import './styles.css'

type Tab = 'home' | 'txs' | 'cards' | 'people'

function Shell() {
  const { status } = useStore()
  const [tab, setTab] = useState<Tab>('home')
  const [detail, setDetail] = useState<string | null>(null)
  const [entry, setEntry] = useState<{ open: boolean; account?: string; editing?: Tx }>({ open: false })
  const [accForm, setAccForm] = useState<{ open: boolean; kind: 'checking' | 'credit_card' }>({ open: false, kind: 'credit_card' })
  const [settings, setSettings] = useState(false)
  const [txAccount, setTxAccount] = useState<string | null>(null)

  if (status === 'loading') return <div className="splash"><StarMark /></div>
  if (status === 'anon') return <Login />

  const openEntry = (account?: string) => setEntry({ open: true, account })
  const openAccForm = (kind: 'checking' | 'credit_card') => setAccForm({ open: true, kind })

  return (
    <EditTxContext.Provider value={(tx) => setEntry({ open: true, editing: tx })}>
    <div className="app">
      {detail ? (
        <CardDetail accountId={detail} onBack={() => setDetail(null)} />
      ) : tab === 'home' ? (
        <Home
          go={(t) => { if (t === 'txs') setTxAccount(null); setTab(t) }}
          onOpenAccount={(id) => { setTxAccount(id); setTab('txs') }}
          onSettings={() => setSettings(true)} onAddAccount={openAccForm}
        />
      ) : tab === 'txs' ? (
        <Transactions accountId={txAccount} onAccountChange={setTxAccount} />
      ) : tab === 'cards' ? (
        <Cards onOpen={setDetail} onAdd={openEntry} onNewCard={() => openAccForm('credit_card')} />
      ) : (
        <People />
      )}

      <nav className="bottom-nav">
        <div className="nav-pill">
          {([
            ['home', IconHome, 'Home'],
            ['txs', IconList, 'Lançamentos'],
            ['cards', IconWallet, 'Cartões'],
            ['people', IconPeople, 'Pessoas'],
          ] as const).map(([id, Icon, label]) => (
            <button
              key={id}
              className={tab === id && !detail ? 'on' : ''}
              onClick={() => { if (id === 'txs') setTxAccount(null); setTab(id); setDetail(null) }}
              aria-label={label}
            >
              <Icon size={20} />
              {tab === id && !detail && <span>{label}</span>}
            </button>
          ))}
        </div>
        <button className="fab" onClick={() => openEntry(detail ?? undefined)} aria-label="Novo lançamento">
          <IconPlus />
        </button>
      </nav>

      <NewEntry
        open={entry.open} defaultAccount={entry.account} editing={entry.editing}
        onClose={() => setEntry({ open: false })}
        onNeedAccount={() => openAccForm('credit_card')}
      />
      <AccountForm open={accForm.open} kind={accForm.kind} onClose={() => setAccForm((s) => ({ ...s, open: false }))} />
      <Settings open={settings} onClose={() => setSettings(false)} />
    </div>
    </EditTxContext.Provider>
  )
}

export default function App() {
  // Rota pública do link de cobrança: /c/<token>
  const shared = location.pathname.match(/^\/c\/([\w-]+)$/)
  if (shared) return <SharedPage token={shared[1]} />

  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
