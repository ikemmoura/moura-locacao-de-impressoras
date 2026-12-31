import { expect, test } from 'vitest'
import type { Item } from './item'
import { andamentoDoPagamento, descreverItens, itensDaCobrancaDaVenda, totalDaVenda } from './venda'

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
test('o andamento mostra a próxima parcela a receber', () => {
  const paga = { status: 'paga' as const, vencimento: '2026-05-10' }
  const aberta = { status: 'aberta' as const, vencimento: '2026-06-10' }
  const ultima = { ...aberta, vencimento: '2026-07-10' }
  expect(andamentoDoPagamento([paga, aberta, ultima])).toEqual({ ...aberta, pagas: 1, parcelas: 3 })
  expect(andamentoDoPagamento([paga])).toEqual({ ...paga, pagas: 1, parcelas: 1 })
  expect(andamentoDoPagamento([])).toBeNull()
})
