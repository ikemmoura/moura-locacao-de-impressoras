import { expect, test } from 'vitest'
import { nomeDaParcela, parcelar } from './parcela'

test('divide por mês, com a sobra dos centavos na primeira', () => {
  const parcelas = parcelar(10_000, 3, '2026-05-10')
  expect(parcelas.map((p) => [p.valorCentavos, p.vencimento])).toEqual([
    [3334, '2026-05-10'],
    [3333, '2026-06-10'],
    [3333, '2026-07-10'],
  ])
  expect(nomeDaParcela(parcelas[1]!)).toBe('parcela 2 de 3')
})
test('o dia 31 cai no último dia dos meses curtos, sem mudar os seguintes', () => {
  expect(parcelar(300, 4, '2026-12-31').map((p) => p.vencimento)).toEqual([
    '2026-12-31',
    '2027-01-31',
    '2027-02-28',
    '2027-03-31',
  ])
})
test('uma parcela só é o total', () => {
  expect(parcelar(999, 1, '2026-05-10')).toMatchObject([{ parcela: 1, parcelas: 1, valorCentavos: 999 }])
})
