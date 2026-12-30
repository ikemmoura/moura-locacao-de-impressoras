import { expect, test, vi } from 'vitest'
import { editorDeLista } from './editorDeLista'

test('adiciona, remove e altera sem tocar na lista original', () => {
  const original = [{ nome: 'Ana' }, { nome: 'Beto' }]
  const trocar = vi.fn()
  const editor = editorDeLista(original, 'contatos', trocar)
  editor.adicionar({ nome: 'Caio' })
  editor.remover(0)
  editor.campo(1, 'nome').mudar('Bia')
  expect(trocar.mock.calls.map(([lista]) => lista.map((x: { nome: string }) => x.nome))).toEqual([
    ['Ana', 'Beto', 'Caio'],
    ['Beto'],
    ['Ana', 'Bia'],
  ])
  expect(original).toEqual([{ nome: 'Ana' }, { nome: 'Beto' }])
  expect(editor.campo(0, 'nome')).toMatchObject({ nome: 'contatos.0.nome', value: 'Ana' })
})
