import { expect, test } from 'vitest'
import { ErroApi } from './api'
import { campoDoItem, lerLista, nomearItem } from './listaDigitada'

const erroEm = (campo?: string) => new ErroApi('Inválido', 400, campo)

test('o erro de um item aponta a posição dele na lista', () => {
  expect(lerLista('pecas', [1, 2], (n) => n * 2)).toEqual([2, 4])
  const falhar = () =>
    lerLista('pecas', [1, 2], (n) => {
      if (n === 2) throw erroEm('valor')
    })
  expect(falhar).toThrow(expect.objectContaining({ campo: 'pecas.1.valor' }))
})
test('cada item recebe só o erro que é dele', () => {
  expect(campoDoItem('pecas', 'pecas.1.valor', 1)).toBe('valor')
  expect(campoDoItem('pecas', 'pecas.10.valor', 1)).toBeUndefined()
  expect(campoDoItem('pecas', undefined, 0)).toBeUndefined()
})
test('a mensagem diz de qual item é o erro', () => {
  expect(nomearItem('pecas', 'Peça', erroEm('pecas.1.valor'))).toMatchObject({ message: 'Peça 2: Inválido' })
  for (const erro of [erroEm('nome'), erroEm(), new Error('x')])
    expect(nomearItem('pecas', 'Peça', erro)).toBe(erro)
})
