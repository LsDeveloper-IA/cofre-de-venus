import { describe, expect, it } from 'vitest'
import { parseBRL, splitEqual, splitWithFixed, sumShares } from './split'

describe('splitEqual', () => {
  it('restaurante R$ 500 em 5', () => {
    const s = splitEqual(50000, [null, 'a', 'b', 'c', 'd'])
    expect(s.every((x) => x.amountCents === 10000)).toBe(true)
  })

  it('centavo extra fica com quem vem primeiro (o usuário)', () => {
    const s = splitEqual(10000, [null, 'a', 'b'])
    expect(s.map((x) => x.amountCents)).toEqual([3334, 3333, 3333])
    expect(sumShares(s)).toBe(10000)
  })

  it('soma sempre fecha', () => {
    for (let total = 1; total < 2000; total += 7) {
      for (let n = 1; n <= 9; n++) {
        const people = [null, ...Array.from({ length: n - 1 }, (_, i) => `p${i}`)]
        expect(sumShares(splitEqual(total, people))).toBe(total)
      }
    }
  })

  it('rejeita pessoa repetida', () => {
    expect(() => splitEqual(100, ['a', 'a'])).toThrow()
  })
})

describe('splitWithFixed', () => {
  it('um pediu prato caro, resto racha', () => {
    const s = splitWithFixed(30000, [null, 'a', 'b'], new Map([['a', 15000]]))
    expect(s).toEqual([
      { personId: null, amountCents: 7500 },
      { personId: 'a', amountCents: 15000 },
      { personId: 'b', amountCents: 7500 },
    ])
  })

  it('fixos acima do total falham', () => {
    expect(() => splitWithFixed(100, ['a'], new Map([['a', 200]]))).toThrow()
  })
})

describe('parseBRL', () => {
  it.each([
    ['1.234,56', 123456],
    ['R$ 49,90', 4990],
    ['12', 1200],
    ['0,1', 10],
  ])('%s -> %i', (input, cents) => expect(parseBRL(input)).toBe(cents))
})
