import { expect, test } from 'vitest'
import { aplicarMovimento, estaAcabando, type Produto } from './estoque'

const toner: Produto = {
  id: 't',
  nome: 'Toner',
  categoria: 'toner',
  serveEm: null,
  avisarEm: 2,
  observacoes: null,
  ativo: true,
  saldo: 3,
  custoCentavos: 10_000,
}

test('avisa ao chegar na quantidade escolhida, menos se desligado ou inativo', () => {
  expect(estaAcabando(toner)).toBe(false)
  expect(estaAcabando({ ...toner, saldo: 2 })).toBe(true)
  expect(estaAcabando({ ...toner, saldo: 0, avisarEm: 0 })).toBe(false)
  expect(estaAcabando({ ...toner, saldo: 0, ativo: false })).toBe(false)
})
test('compra muda o custo pela média', () => {
  const compra = { tipo: 'entrada', quantidade: 1, custoCentavos: 14_000 } as const
  expect(aplicarMovimento(toner, compra)).toMatchObject({ saldo: 4, custoCentavos: 11_000 })
  expect(aplicarMovimento({ ...toner, saldo: 0 }, compra)).toMatchObject({ saldo: 1, custoCentavos: 14_000 })
})
test('saída e contagem mudam só o saldo; devolver desfaz a saída', () => {
  const saida = { tipo: 'saida', quantidade: -2, custoCentavos: 10_000 } as const
  const depois = aplicarMovimento(toner, saida)
  expect(depois).toMatchObject({ saldo: 1, custoCentavos: 10_000 })
  expect(aplicarMovimento(depois, { ...saida, tipo: 'devolucao', quantidade: 2 })).toEqual(toner)
  expect(aplicarMovimento(toner, { tipo: 'contagem', quantidade: 5, custoCentavos: 1 })).toMatchObject({
    saldo: 8,
    custoCentavos: 10_000,
  })
})
