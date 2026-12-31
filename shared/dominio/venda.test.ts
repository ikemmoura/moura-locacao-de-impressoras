import { expect, test } from 'vitest'
import type { Item } from './item'
import { descreverItens, itensDaCobrancaDaVenda, totalDaVenda } from './venda'

const toner: Item = { produtoId: 't', descricao: 'Toner', quantidade: 2, valorCentavos: 5000 }
const mouse: Item = { produtoId: 'm', descricao: 'Mouse', quantidade: 1, valorCentavos: 3000 }

test('o desconto sai do total e aparece na cobrança', () => {
  const venda = { itens: [toner, mouse], descontoCentavos: 1000 }
  expect(totalDaVenda(venda)).toBe(12_000)
  expect(itensDaCobrancaDaVenda(venda).at(-1)).toEqual({ descricao: 'Desconto', valorCentavos: -1000 })
  expect(itensDaCobrancaDaVenda({ ...venda, descontoCentavos: 0 })).toHaveLength(2)
})
test('resume os produtos em uma linha', () => {
  expect(descreverItens([toner])).toBe('2x Toner')
  expect(descreverItens([toner, mouse, mouse])).toBe('2x Toner e mais 2')
  expect(descreverItens([])).toBe('')
})
