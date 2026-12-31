import { expect, test } from 'vitest'
import { cobrarItens, somarItens, variacoesDoEstoque, type Item } from './item'

const item = (produtoId: string, quantidade: number, valorCentavos = 1000): Item => ({
  produtoId,
  descricao: `Produto ${produtoId}`,
  quantidade,
  valorCentavos,
})

test('o valor é a quantidade vezes o preço de cada', () => {
  const itens = [item('a', 2), item('b', 1, 500)]
  expect(somarItens(itens)).toBe(2500)
  expect(cobrarItens(itens)).toEqual([
    { descricao: '2x Produto a', valorCentavos: 2000 },
    { descricao: '1x Produto b', valorCentavos: 500 },
  ])
})
test('no estoque, só a diferença entre os itens de antes e de depois', () => {
  const antes = [item('fica', 1), item('sai', 2), item('muda', 3)]
  const depois = [item('fica', 1), item('muda', 1), item('nova', 1), item('nova', 1)]
  expect([...variacoesDoEstoque(antes, depois)]).toEqual([
    ['sai', 2],
    ['muda', 2],
    ['nova', -2],
  ])
})
