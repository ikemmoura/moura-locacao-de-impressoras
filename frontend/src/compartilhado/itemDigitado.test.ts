import { expect, test } from 'vitest'
import { editarItem, escolherProduto, itemEmBranco, lerItem, lerValor, totalDigitado } from './itemDigitado'

const toner = { id: 't1', nome: 'Toner 26A', saldo: 3, precoCentavos: 5000 }

test('lê o item digitado e aponta o campo errado', () => {
  const item = { ...itemEmBranco(), produto: toner, quantidade: '2', valor: '50,00' }
  expect(lerItem(item)).toEqual({ produtoId: 't1', quantidade: 2, valorCentavos: 5000 })
  const erroDe = (parte: object) => {
    try {
      return lerItem({ ...item, ...parte })
    } catch (erro) {
      return erro
    }
  }
  expect(erroDe({ produto: undefined })).toMatchObject({ campo: 'produtoId' })
  expect(erroDe({ quantidade: 'x' })).toMatchObject({ campo: 'quantidade' })
  expect(erroDe({ valor: 'x' })).toMatchObject({ campo: 'valorCentavos' })
})
test('sem valor, é de graça', () => {
  expect(lerValor(' ', 'x')).toBe(0)
})
test('escolher o produto traz o preço de venda', () => {
  const escolhido = escolherProduto(itemEmBranco(), toner)
  expect(escolhido).toMatchObject({ produto: toner, valor: '50,00' })
  expect(escolherProduto(escolhido, undefined).valor).toBe('50,00')
  expect(escolherProduto(escolhido, { ...toner, precoCentavos: null }).valor).toBe('')
})
test('um item já gravado volta para o formulário', () => {
  const item = { produtoId: 't1', descricao: 'Toner 26A', quantidade: 2, valorCentavos: 5050 }
  expect(editarItem(item)).toMatchObject({ produto: { id: 't1' }, quantidade: '2', valor: '50,50' })
})
test('o total acompanha a digitação, ignorando o que ainda não é número', () => {
  const itens = [
    { ...itemEmBranco(), quantidade: '2', valor: '50,00' },
    { ...itemEmBranco(), quantidade: '', valor: '9' },
  ]
  expect(totalDigitado(itens)).toBe(10_000)
})
