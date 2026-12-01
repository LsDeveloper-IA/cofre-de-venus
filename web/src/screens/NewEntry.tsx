import { useMemo, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { todayIso, useStore, type Tx } from '../data/store'
import { formatBRL, parseBRL, splitEqual } from '../lib/split'

/** Folha do botão "+" e da edição: despesa ou receita, com divisão entre pessoas. */
export function NewEntry({ open, onClose, defaultAccount, editing, onNeedAccount }: {
  open: boolean
  onClose: () => void
  defaultAccount?: string
  editing?: Tx | null
  onNeedAccount: () => void
}) {
  const { state, addTx, editTx, deleteTx, addPerson } = useStore()
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [accountId, setAccountId] = useState('')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [date, setDate] = useState(todayIso())
  const [split, setSplit] = useState(false)
  const [with_, setWith] = useState<Set<string>>(new Set())
  const [newName, setNewName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // ao abrir: preenche com o lançamento em edição, ou pré-seleciona a conta de onde veio
  const [lastOpen, setLastOpen] = useState(false)
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open && editing) {
      const people = editing.shares.filter((s) => s.personId).map((s) => s.personId!)
      setKind(editing.kind)
      setAmount((editing.totalCents / 100).toFixed(2).replace('.', ','))
      setDescription(editing.description)
      setAccountId(editing.accountId)
      setCategoryId(editing.categoryId)
      setDate(editing.date)
      setSplit(people.length > 0)
      setWith(new Set(people))
      setError('')
    } else if (open) {
      const fallback = state.accounts.find((a) => a.kind === 'credit_card') ?? state.accounts[0]
      setKind('expense'); setAmount(''); setDescription(''); setCategoryId(null)
      setSplit(false); setWith(new Set()); setError('')
      setAccountId(defaultAccount ?? fallback?.id ?? '')
      setDate(todayIso())
    }
  }

  // divisão personalizada (não igual) seria refeita em partes iguais ao salvar
  const customSplit = (() => {
    if (!editing || editing.shares.length < 2) return false
    const ids = [null, ...editing.shares.filter((s) => s.personId).map((s) => s.personId)]
    const eq = splitEqual(editing.totalCents, ids)
    return editing.shares.some((s) => eq.find((e) => e.personId === s.personId)?.amountCents !== s.amountCents)
  })()
  const paidNames = editing
    ? editing.shares.filter((s) => s.settled && s.personId).map((s) => state.people.find((p) => p.id === s.personId)?.name).filter(Boolean)
    : []

  const accounts = kind === 'income' ? state.accounts.filter((a) => a.kind === 'checking') : state.accounts
  const categories = state.categories.filter((c) => c.kind === kind)
  const cents = (() => { try { return parseBRL(amount) } catch { return 0 } })()
  const parts = useMemo(() => {
    if (!split || cents <= 0) return null
    try { return splitEqual(cents, [null, ...state.people.filter((p) => with_.has(p.id)).map((p) => p.id)]) } catch { return null }
  }, [split, cents, with_, state.people])

  async function save() {
    setError('')
    if (cents <= 0) return setError('Informe o valor')
    if (!description.trim()) return setError('Informe uma descrição')
    if (!accountId) return setError(kind === 'income' ? 'Cadastre uma conta primeiro' : 'Escolha conta ou cartão')
    const shares = kind === 'expense' && parts && parts.length > 1 ? parts : [{ personId: null, amountCents: cents }]
    setBusy(true)
    try {
      const data = { accountId, kind, description: description.trim(), categoryId, totalCents: cents, date, shares }
      if (editing) await editTx(editing.id, data)
      else await addTx(data)
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!editing || !confirm(`Excluir "${editing.description}"? Não dá para desfazer.`)) return
    setBusy(true)
    try { await deleteTx(editing.id); onClose() } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  async function onAddPerson() {
    const name = newName.trim()
    if (!name) return
    const p = await addPerson(name)
    setWith((s) => new Set([...s, p.id])); setNewName('')
  }

  if (open && state.accounts.length === 0) {
    return (
      <Sheet open onClose={onClose}>
        <div className="entry">
          <p className="empty">Para lançar, cadastre antes uma conta ou um cartão.</p>
          <button className="btn-primary" onClick={() => { onClose(); onNeedAccount() }}>Cadastrar</button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="entry">
        {editing && <h2 className="sheet-title">Editar lançamento</h2>}
        <div className="seg wide">
          <button className={kind === 'expense' ? 'on' : ''} onClick={() => { setKind('expense'); setCategoryId(null) }}>Despesa</button>
          <button
            className={kind === 'income' ? 'on income' : ''}
            onClick={() => { setKind('income'); setSplit(false); setCategoryId(null); setAccountId(state.accounts.find((a) => a.kind === 'checking')?.id ?? '') }}
          >Receita</button>
        </div>

        <input
          className={`amount-input ${kind}`} inputMode="decimal" placeholder="R$ 0,00"
          value={amount} onChange={(e) => setAmount(e.target.value)}
        />
        <input placeholder={kind === 'income' ? 'Descrição (ex.: Salário)' : 'Descrição (ex.: Restaurante)'} value={description} onChange={(e) => setDescription(e.target.value)} />

        <span className="field-label">{kind === 'income' ? 'Conta' : 'Conta ou cartão'}</span>
        <div className="chips scroll">
          {accounts.map((a) => (
            <button key={a.id} className={`chip ${accountId === a.id ? 'on' : ''}`} onClick={() => setAccountId(a.id)}>
              <i className="swatch" style={{ background: a.color }} />
              {a.name}{a.kind === 'credit_card' ? ' · cartão' : ''}
            </button>
          ))}
        </div>

        <span className="field-label">Categoria</span>
        <div className="chips scroll">
          {categories.map((c) => (
            <button key={c.id} className={`chip ${categoryId === c.id ? 'on' : ''}`} onClick={() => setCategoryId(c.id)}>
              {c.icon} {c.name}
            </button>
          ))}
        </div>

        <label className="field-label">Data<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>

        {kind === 'expense' && (
          <div className={`split-box ${split ? 'on' : ''}`}>
            <label className="switch-row">
              <span><b>Dividir com pessoas</b><small>Paguei por todo mundo</small></span>
              <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} />
            </label>

            {split && (
              <>
                <div className="chips">
                  <span className="chip on fixed">Eu</span>
                  {state.people.map((p) => (
                    <button
                      key={p.id}
                      className={`chip ${with_.has(p.id) ? 'on' : ''}`}
                      onClick={() => { const s = new Set(with_); if (s.has(p.id)) s.delete(p.id); else s.add(p.id); setWith(s) }}
                    >{p.name}</button>
                  ))}
                </div>
                <div className="row">
                  <input placeholder="Nova pessoa" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onAddPerson()} />
                  <button className="btn-small" onClick={onAddPerson}>Adicionar</button>
                </div>
                {parts && parts.length > 1 && (
                  <p className="split-preview">
                    {parts.length} partes de <b>{formatBRL(parts.at(-1)!.amountCents)}</b>
                    {parts[0].amountCents !== parts.at(-1)!.amountCents && ' · o centavo extra fica com você'}
                    <br />A receber: <b className="money-orange">{formatBRL(cents - parts[0].amountCents)}</b>
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {editing && split && (paidNames.length > 0 || customSplit) && (
          <p className="hint left">
            {paidNames.length > 0 && <>{paidNames.join(', ')} já {paidNames.length > 1 ? 'pagaram' : 'pagou'} e continua{paidNames.length > 1 ? 'm' : ''} como pago. </>}
            {customSplit && 'Essa divisão tinha valores diferentes por pessoa; ao salvar, ela volta a ser em partes iguais.'}
          </p>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn-primary" onClick={save} disabled={busy}>{busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar'}</button>
        {editing && <button className="btn-danger" onClick={remove} disabled={busy}>Excluir lançamento</button>}
      </div>
    </Sheet>
  )
}
