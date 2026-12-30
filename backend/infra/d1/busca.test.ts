import { expect, test } from 'vitest'
import { palavrasDaBusca, textoDeBusca } from './busca'

test('monta o texto de busca ignorando vazios', () => {
  expect(textoDeBusca('São José', null, undefined, '123')).toBe('sao jose 123')
})
test('separa palavras e limpa números com pontuação', () => {
  expect(palavrasDaBusca(' JOSÉ  padaria ')).toEqual(['jose', 'padaria'])
  expect(palavrasDaBusca('11.222.333/0001-81')).toEqual(['11222333000181'])
  expect(palavrasDaBusca('(51) 99999-1234')).toEqual(['51999991234'])
  expect(palavrasDaBusca('  ')).toEqual([])
  expect(palavrasDaBusca('---')).toEqual(['---'])
})
