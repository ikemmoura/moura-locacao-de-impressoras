import { expect, test } from 'vitest'
import { estaAcabando, variacaoDoSaldo } from './estoque'

test('avisa ao chegar na quantidade escolhida, menos se o aviso está desligado', () => {
  expect(estaAcabando({ avisarEm: 2, saldo: 3 })).toBe(false)
  expect(estaAcabando({ avisarEm: 2, saldo: 2 })).toBe(true)
  expect(estaAcabando({ avisarEm: 0, saldo: 0 })).toBe(false)
})
test('entrada soma ao saldo e saída tira', () => {
  expect([variacaoDoSaldo('entrada', 3), variacaoDoSaldo('saida', 3)]).toEqual([3, -3])
})
