/**
 * Divisão de despesas entre pessoas.
 * Tudo em centavos (inteiros). `personId: null` = o próprio usuário.
 */

export type PersonId = string | null

export interface Share {
  personId: PersonId
  amountCents: number
}

/**
 * Divide igualmente. Os centavos que sobram vão para os primeiros da lista
 * (por padrão o próprio usuário vem primeiro, então ele absorve o centavo
 * extra e ninguém é cobrado a mais).
 *
 *   splitEqual(10000, [null, 'a', 'b']) -> 3334, 3333, 3333
 */
export function splitEqual(totalCents: number, people: PersonId[]): Share[] {
  assertCents(totalCents)
  if (people.length === 0) throw new Error('Informe ao menos uma pessoa')
  if (new Set(people).size !== people.length) throw new Error('Pessoa repetida na divisão')

  const base = Math.floor(totalCents / people.length)
  let remainder = totalCents - base * people.length

  return people.map((personId) => {
    const extra = remainder > 0 ? 1 : 0
    remainder -= extra
    return { personId, amountCents: base + extra }
  })
}

/**
 * Valores definidos à mão para alguns; o restante é dividido igualmente
 * entre quem ficou sem valor. Ex.: um pediu prato caro, o resto racha.
 */
export function splitWithFixed(
  totalCents: number,
  people: PersonId[],
  fixed: Map<PersonId, number>,
): Share[] {
  assertCents(totalCents)
  const fixedSum = [...fixed.values()].reduce((a, b) => a + b, 0)
  if (fixedSum > totalCents) throw new Error('Valores fixos passam do total')

  const free = people.filter((p) => !fixed.has(p))
  const rest = totalCents - fixedSum
  if (free.length === 0 && rest !== 0) throw new Error('Valores fixos não fecham o total')

  const freeShares = free.length ? splitEqual(rest, free) : []
  const byPerson = new Map(freeShares.map((s) => [s.personId, s.amountCents]))

  return people
    .map((personId) => ({ personId, amountCents: fixed.get(personId) ?? byPerson.get(personId) ?? 0 }))
    .filter((s) => s.amountCents > 0)
}

export function sumShares(shares: Share[]): number {
  return shares.reduce((acc, s) => acc + s.amountCents, 0)
}

function assertCents(v: number) {
  if (!Number.isInteger(v) || v <= 0) throw new Error('Valor deve ser inteiro em centavos e positivo')
}

// ---------------------------------------------------------------------
// Formatação
// ---------------------------------------------------------------------
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const formatBRL = (cents: number) => brl.format(cents / 100)

/** "1.234,56" | "1234,5" | "12" -> centavos */
export function parseBRL(input: string): number {
  const clean = input.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')
  const n = Number(clean)
  if (!Number.isFinite(n)) throw new Error('Valor inválido')
  return Math.round(n * 100)
}
