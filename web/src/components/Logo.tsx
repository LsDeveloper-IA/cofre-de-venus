/** Marca do Cofre de Vênus: estrela de 4 pontas (Estrela Dalva = Vênus) + brilho menor. */
export function StarMark({ color = 'var(--gold)', spark = '#f3dfa8', className }: {
  color?: string
  spark?: string
  className?: string
}) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden>
      <path d="M44 22 Q44 51 70 51 Q44 51 44 80 Q44 51 18 51 Q44 51 44 22 Z" fill={color} />
      <path d="M67 18 Q67 29 76 29 Q67 29 67 40 Q67 29 58 29 Q67 29 67 18 Z" fill={spark} />
    </svg>
  )
}

export function Brand({ small = false, tagline = false }: { small?: boolean; tagline?: boolean }) {
  return (
    <div className={`brand ${small ? 'small' : ''}`}>
      <StarMark className="brand-mark" />
      <span className="brand-name">Cofre de <em>Vênus</em></span>
      {tagline && <span className="brand-tag">suas finanças, divididas sem dor de cabeça</span>}
    </div>
  )
}
