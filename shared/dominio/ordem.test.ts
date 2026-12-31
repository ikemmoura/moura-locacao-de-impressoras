import { expect, test } from 'vitest'
import { emAndamento, itensDaCobranca, totalDaOrdem, variacoesDoEstoque, type Peca } from './ordem'

const peca = (produtoId: string, quantidade: number, valorCentavos = 1000): Peca => ({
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
test('no estoque, só a diferença entre as peças de antes e de depois', () => {
  const antes = [peca('fica', 1), peca('sai', 2), peca('muda', 3)]
  const depois = [peca('fica', 1), peca('muda', 1), peca('nova', 1), peca('nova', 1)]
  expect([...variacoesDoEstoque(antes, depois)]).toEqual([
    ['sai', 2],
    ['muda', 2],
    ['nova', -2],
  ])
})
test('entregue ou cancelada não está mais em andamento', () => {
  const status = ['aberta', 'pronta', 'entregue', 'cancelada'] as const
  expect(status.filter((s) => emAndamento({ status: s }))).toEqual(['aberta', 'pronta'])
})
