import { expect, test } from 'vitest'
import { hojeNoBrasil, somarDias } from '../../shared/dominio/data'
import { chamar, db } from './preparo'

const HOJE = hojeNoBrasil()

async function criar(rota: string, corpo: unknown) {
  const r = await chamar('POST', rota, corpo)
  expect(r.corpo.erro).toBeUndefined()
  return r.corpo
}
const produto = (parte: object = {}) => criar('/estoque', { nome: 'Rolo fusor', categoria: 'peca', ...parte })
const comprar = (id: string, quantidade: number, custoCentavos: number, data = HOJE) =>
  criar(`/estoque/${id}/compras`, { quantidade, custoCentavos, data })
const modelo = () => criar('/modelos', { marca: 'HP', modelo: 'M402', quantidade: 2 })
const impressora = async () => criar('/impressoras', { numeroSerie: 'S1', modeloId: (await modelo()).id })
test('saldo, custo médio, histórico e filtros', async () => {
  const { id } = await produto({ serveEm: 'HP M402', avisarEm: 2 })
  await comprar(id, 2, 10_000)
  await comprar(id, 2, 14_000)
  const { id: impressoraId } = await impressora()
  const saida = { quantidade: 2, impressoraId, data: somarDias(HOJE, -1) }
  expect(await criar(`/estoque/${id}/saidas`, saida)).toMatchObject({ saldo: 2, custoCentavos: 12_000 })
  expect((await chamar('GET', '/estoque?situacao=acabando&q=m402')).corpo.total).toBe(1)
  expect((await chamar('GET', '/estoque?categoria=toner')).corpo.total).toBe(0)
  expect((await chamar('GET', '/painel')).corpo.produtosAcabando).toBe(1)

  await criar(`/estoque/${id}/contagens`, { contado: 5, data: HOJE })
  const historico = (await chamar('GET', `/estoque/${id}/movimentos`)).corpo.itens
  expect(historico.map((m: any) => m.quantidade)).toEqual([3, 2, 2, -2])
  expect(historico[3]).toMatchObject({ impressora: 'HP M402, série S1', devolvido: false })

  const devolver = () => chamar('POST', `/estoque/movimentos/${historico[3].id}/devolucao`)
  expect((await devolver()).corpo.saldo).toBe(7)
  expect(await devolver()).toMatchObject({ status: 409, corpo: { erro: 'Esta saída já foi devolvida' } })
  expect((await chamar('GET', `/estoque/${id}`)).corpo).toMatchObject({ saldo: 7, custoCentavos: 12_000 })
})

test('nome único e saldo que nunca fica negativo, nem com saídas simultâneas', async () => {
  const { id } = await produto()
  expect((await chamar('POST', '/estoque', { nome: 'ROLO fusor', categoria: 'peca' })).status).toBe(409)
  await comprar(id, 1, 100)
  const saida = () =>
    chamar('POST', `/estoque/${id}/saidas`, { quantidade: 1, impressoraId: null, data: HOJE })
  const respostas = await Promise.all([saida(), saida(), saida()])
  expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409])
  await expect(db.prepare('UPDATE produtos SET saldo = -1').run()).rejects.toThrow(/CHECK/)
  const soma = await db.prepare('SELECT sum(quantidade) n FROM movimentos_estoque').first()
  expect([soma.n, (await chamar('GET', `/estoque/${id}`)).corpo.saldo]).toEqual([0, 0])
})
