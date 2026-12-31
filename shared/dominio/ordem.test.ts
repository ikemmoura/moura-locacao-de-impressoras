import { expect, test } from 'vitest'
import type { Item } from './item'
import { emAndamento, itensDaCobranca, totalDaOrdem } from './ordem'

const peca = (produtoId: string, quantidade: number, valorCentavos = 1000): Item => ({
  produtoId,
  descricao: `Peça ${produtoId}`,
  quantidade,
  valorCentavos,
})

test('total é a mão de obra mais as peças', () => {
  const ordem = { maoDeObraCentavos: 8000, pecas: [peca('a', 2), peca('b', 1, 500)] }
  expect(totalDaOrdem(ordem)).toBe(10_500)
  expect(itensDaCobranca(ordem)).toEqual([
    { descricao: 'Mão de obra', valorCentavos: 8000 },
    { descricao: '2x Peça a', valorCentavos: 2000 },
    { descricao: '1x Peça b', valorCentavos: 500 },
  ])
  expect(itensDaCobranca({ maoDeObraCentavos: 0, pecas: [] })).toEqual([])
})
test('entregue ou cancelada não está mais em andamento', () => {
  const status = ['aberta', 'pronta', 'entregue', 'cancelada'] as const
  expect(status.filter((s) => emAndamento({ status: s }))).toEqual(['aberta', 'pronta'])
})
