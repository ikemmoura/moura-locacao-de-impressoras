import { expect, test } from 'vitest'
import { comSerie, disponiveis, juntarModelos, semSerie, type Modelo } from './modelo'

const hp: Modelo = {
  id: 'm',
  marca: 'HP',
  modelo: 'M402',
  colorida: false,
  quantidade: 10,
  observacoes: null,
  contagem: { disponivel: 1, locada: 4, manutencao: 2, baixada: 3 },
}

test('disponíveis incluem as que ainda não têm número de série; baixadas não contam', () => {
  expect([comSerie(hp), semSerie(hp), disponiveis(hp)]).toEqual([7, 3, 4])
})
test('junta linhas do mesmo modelo, sem diferenciar maiúsculas', () => {
  const linha = { marca: 'HP', modelo: 'M402', colorida: false, quantidade: 1, observacoes: null }
  const linhas = [linha, { ...linha, modelo: 'm402', quantidade: 4 }, { ...linha, modelo: 'M428' }]
  expect(juntarModelos(linhas).map((m) => [m.modelo, m.quantidade])).toEqual([
    ['M402', 5],
    ['M428', 1],
  ])
})
