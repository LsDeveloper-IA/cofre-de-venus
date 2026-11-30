import { useEffect, useState } from 'react'
import { useStore } from '../data/store'
import { authApi } from '../lib/api'
import { IconChevron, IconMail } from '../components/icons'
import { Brand } from '../components/Logo'

type Mode = 'choose' | 'signin' | 'signup'

export function Login() {
  const { onLoggedIn } = useStore()
  const [mode, setMode] = useState<Mode>('choose')
  const [google, setGoogle] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { authApi.config().then((c) => setGoogle(c.google)).catch(() => {}) }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      if (mode === 'signup') await authApi.signUp(name.trim(), email.trim(), password)
      else await authApi.signIn(email.trim(), password)
      await onLoggedIn()
    } catch (err) {
      setError(translate((err as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen login">
      {mode !== 'choose' && (
        <button className="icon-btn back" onClick={() => { setMode('choose'); setError('') }} aria-label="Voltar">
          <IconChevron dir="left" />
        </button>
      )}
      <Brand small={mode !== 'choose'} tagline={mode === 'choose'} />

      {mode === 'choose' ? (
        <div className="login-actions">
          {google && (
            <button className="btn-white" onClick={() => authApi.google()}>
              <GoogleG /> Continuar com Google
            </button>
          )}
          <button className="btn-primary" onClick={() => setMode('signin')}>
            <IconMail /> Continuar com E-mail
          </button>
          <button className="link" onClick={() => setMode('signup')}>Cadastrar</button>
        </div>
      ) : (
        <form className="login-form" onSubmit={submit}>
          {mode === 'signup' && (
            <label>Nome<input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} /></label>
          )}
          <label>Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label>Senha
            <input
              type="password" required minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'signup' ? 'Criar conta' : 'Continuar'}
          </button>
          <button className="link" type="button" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError('') }}>
            {mode === 'signup' ? 'Já tenho conta' : 'Criar uma conta'}
          </button>
        </form>
      )}
    </div>
  )
}

function translate(msg: string) {
  const m = msg.toLowerCase()
  if (m.includes('invalid email or password')) return 'E-mail ou senha incorretos'
  if (m.includes('already exists')) return 'Já existe uma conta com esse e-mail'
  if (m.includes('password too short')) return 'A senha precisa ter ao menos 8 caracteres'
  return msg
}

const GoogleG = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.2" />
    <path d="M12 12h8" stroke="currentColor" strokeWidth="2.2" />
  </svg>
)
