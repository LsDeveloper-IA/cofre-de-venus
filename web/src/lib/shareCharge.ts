/**
 * Envio da cobrança — o "print" que ela já manda hoje, só que gerado pelo app.
 *
 * 1. Gera PNG do componente <ChargeCard> (html-to-image).
 * 2. No celular: abre a folha de compartilhar do sistema (WhatsApp etc.)
 *    com a imagem + um texto curto.
 * 3. Sem suporte (desktop): baixa a imagem e copia o texto.
 */
import { toBlob } from 'html-to-image'
import { formatBRL } from './split'

export interface ChargeItem {
  date: string // ISO yyyy-mm-dd
  description: string
  amountCents: number
}

export interface Charge {
  ownerName: string
  pixKey?: string | null
  personName: string
  items: ChargeItem[]
}

export const chargeTotal = (c: Charge) => c.items.reduce((a, i) => a + i.amountCents, 0)

export function chargeText(c: Charge): string {
  const lines = c.items.map((i) => `• ${fmtDate(i.date)} ${i.description}: ${formatBRL(i.amountCents)}`)
  return [
    `Oi, ${c.personName}! Segue o resumo:`,
    ...lines,
    `*Total: ${formatBRL(chargeTotal(c))}*`,
    c.pixKey ? `Pix: ${c.pixKey}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

export async function shareCharge(node: HTMLElement, c: Charge): Promise<'shared' | 'downloaded'> {
  const blob = await toBlob(node, { pixelRatio: 2, cacheBust: true })
  if (!blob) throw new Error('Não foi possível gerar a imagem')

  const file = new File([blob], `cobranca-${slug(c.personName)}.png`, { type: 'image/png' })
  const text = chargeText(c)

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text })
      return 'shared'
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'shared' // usuário fechou a folha
      throw e
    }
  }

  // Fallback desktop
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
  a.click()
  URL.revokeObjectURL(url)
  await navigator.clipboard?.writeText(text).catch(() => {})
  return 'downloaded'
}

export const fmtDate = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
