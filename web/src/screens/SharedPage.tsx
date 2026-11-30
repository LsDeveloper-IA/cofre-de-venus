import { useEffect, useState } from 'react'
import { ChargeCard } from '../components/ChargeCard'
import { api, type SharedStatement } from '../lib/api'

/** Página pública /c/:token — o que a pessoa vê ao abrir o link de cobrança. */
export function SharedPage({ token }: { token: string }) {
  const [data, setData] = useState<SharedStatement | null>(null)
  const [error, setError] = useState('')

  useEffect(() => { api.shared(token).then(setData).catch((e) => setError(e.message)) }, [token])

  return (
    <div className="shared-page">
      {data && <ChargeCard charge={data} />}
      {data?.pixKey && (
        <button className="btn-primary" onClick={() => navigator.clipboard?.writeText(data.pixKey!)}>Copiar chave Pix</button>
      )}
      {error && <p className="empty">{error}</p>}
      {!data && !error && <p className="empty">Carregando…</p>}
    </div>
  )
}
