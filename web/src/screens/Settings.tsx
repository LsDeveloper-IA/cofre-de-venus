import { useState } from 'react'
import { Sheet } from '../components/Sheet'
import { useStore } from '../data/store'

export function Settings({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, updateProfile, logout } = useStore()
  const [name, setName] = useState(state.userName)
  const [pix, setPix] = useState(state.pixKey)
  const [saved, setSaved] = useState(false)

  const [lastOpen, setLastOpen] = useState(open)
  if (open !== lastOpen) { setLastOpen(open); if (open) { setName(state.userName); setPix(state.pixKey); setSaved(false) } }

  return (
    <Sheet open={open} onClose={onClose} title="Configurações">
      <div className="entry">
        <label className="field-label">Seu nome (aparece na cobrança)<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field-label">Chave Pix (aparece na cobrança)<input value={pix} onChange={(e) => setPix(e.target.value)} placeholder="e-mail, celular, CPF ou aleatória" /></label>
        <button className="btn-primary" onClick={async () => { await updateProfile({ name, pixKey: pix }); setSaved(true) }}>
          {saved ? 'Salvo ✓' : 'Salvar'}
        </button>
        <button className="btn-ghost" onClick={logout}>Sair</button>
      </div>
    </Sheet>
  )
}
