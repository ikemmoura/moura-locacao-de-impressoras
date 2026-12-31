import { expect, test } from 'vitest'
import { agruparPorSetor, descreverLugar, setoresDe } from './setor'

const itens = [
  { id: 1, setor: 'Segurança' },
  { id: 2, setor: null },
  { id: 3, setor: 'Educação' },
  { id: 4, setor: 'educacao ' },
  { id: 5 },
]

test('agrupa em ordem alfabética, sem separar por acento ou maiúscula, e deixa os sem setor no fim', () => {
  expect(agruparPorSetor(itens).map((g) => [g.setor, g.itens.map((i) => i.id)])).toEqual([
    ['Educação', [3, 4]],
    ['Segurança', [1]],
    [null, [2, 5]],
  ])
})
test('lista os setores já usados uma vez cada', () => {
  expect(setoresDe(itens)).toEqual(['Educação', 'Segurança'])
  expect(setoresDe([])).toEqual([])
})
test('descreve o lugar com o que foi informado', () => {
  expect(descreverLugar({ local: 'Centro', setor: 'Saúde' })).toBe('Centro, setor Saúde')
  expect(descreverLugar({ local: null, setor: 'Saúde' })).toBe('setor Saúde')
  expect(descreverLugar({ local: 'Centro' })).toBe('Centro')
  expect(descreverLugar({ local: null, setor: null })).toBe('')
})
