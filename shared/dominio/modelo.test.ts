import { expect, test } from 'vitest'
import { disponiveis, juntarModelos, type Modelo } from './modelo'

const hp: Modelo = {
  id: 'm',
  marca: 'HP',
  modelo: 'M402',
  quantidade: 10,
  observacoes: null,
  locadas: 4,
}

test('disponíveis são as que não estão em um contrato', () => {
  expect(disponiveis(hp)).toBe(6)
})
test('junta linhas do mesmo modelo, sem diferenciar maiúsculas', () => {
  const linha = { marca: 'HP', modelo: 'M402', quantidade: 1, observacoes: null }
  const linhas = [linha, { ...linha, modelo: 'm402', quantidade: 4 }, { ...linha, modelo: 'M428' }]
  expect(juntarModelos(linhas).map((m) => [m.modelo, m.quantidade])).toEqual([
    ['M402', 5],
    ['M428', 1],
  ])
})
