import { expect, test } from 'vitest'
import { editarPeca, lerPeca, lerValor, pecaEmBranco, totalDigitado } from './pecaDigitada'

const toner = { id: 't1', nome: 'Toner 26A', saldo: 3 }

test('lê a peça digitada e aponta o campo errado', () => {
  const peca = { ...pecaEmBranco(), produto: toner, quantidade: '2', valor: '50,00' }
  expect(lerPeca(peca)).toEqual({ produtoId: 't1', quantidade: 2, valorCentavos: 5000 })
  const erroDe = (parte: object) => {
    try {
      return lerPeca({ ...peca, ...parte })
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
test('uma peça já usada volta para o formulário', () => {
  const peca = { produtoId: 't1', descricao: 'Toner 26A', quantidade: 2, valorCentavos: 5050 }
  expect(editarPeca(peca)).toMatchObject({ produto: { id: 't1' }, quantidade: '2', valor: '50,50' })
})
test('o total acompanha a digitação, ignorando o que ainda não é número', () => {
  const pecas = [
    { ...pecaEmBranco(), quantidade: '2', valor: '50,00' },
    { ...pecaEmBranco(), quantidade: '', valor: '9' },
  ]
  expect(totalDigitado('80', pecas)).toBe(18_000)
  expect(totalDigitado('8,', pecas)).toBe(10_000)
})
