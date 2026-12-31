import { expect, test } from 'vitest'
import { hojeNoBrasil } from '../../shared/dominio/data'
import { chamar, db } from './preparo'

const HOJE = hojeNoBrasil()

async function criar(rota: string, corpo: unknown) {
  const r = await chamar('POST', rota, corpo)
  expect(r.corpo.erro).toBeUndefined()
  return r.corpo
}
const recepcao = { equipamento: 'Notebook Dell', numeroSerie: 'ab1', defeito: 'Não liga' }
async function abrir(nome = 'Sol') {
  const enderecos = [{ descricao: 'Matriz', logradouro: 'Rua A', cidade: 'Lagoa', uf: 'RS' }]
  const cliente = await criar('/clientes', { tipo: 'PJ', nome, telefone: '54 1', enderecos })
  return criar('/ordens', { ...recepcao, clienteId: cliente.id })
}
const toner = () => criar('/estoque', { nome: 'Toner 26A', saldo: 3 })
const preencher = (id: string, produtoId: string, quantidade: number) =>
  chamar('PUT', `/ordens/${id}`, {
    ...recepcao,
    servico: 'Troca',
    maoDeObraCentavos: 8000,
    pecas: [{ produtoId, quantidade, valorCentavos: 5000 }],
  })
const saldo = async () => (await chamar('GET', '/estoque')).corpo.itens[0].saldo
const listar = async (q: string) => (await chamar('GET', `/ordens${q}`)).corpo

test('da chegada à entrega: número, busca, estoque e cobrança', async () => {
  const ordem = await abrir()
  expect(ordem).toMatchObject({
    numero: 1,
    numeroSerie: 'AB1',
    status: 'aberta',
    abertaEm: HOJE,
    cliente: { nome: 'Sol', telefone: '54 1', enderecos: [{ logradouro: 'Rua A' }] },
    cobrancas: [],
  })
  expect((await abrir('Lua')).numero).toBe(2)
  for (const q of ['sol', 'dell ab1', 'ab1 sol']) expect((await listar(`?q=${q}`)).total).toBeGreaterThan(0)
  expect((await listar('?q=lua')).itens).toMatchObject([{ numero: 2, clienteNome: 'Lua' }])

  const produto = await toner()
  expect((await preencher(ordem.id, produto.id, 2)).corpo.pecas[0].descricao).toBe('Toner 26A')
  const [saida] = (await chamar('GET', `/estoque/${produto.id}/movimentos`)).corpo
  expect(saida).toMatchObject({ tipo: 'saida', quantidade: -2, origem: 'OS 1' })
  expect((await preencher(ordem.id, produto.id, 9)).corpo.campo).toBe('pecas.0.quantidade')
  expect(await saldo()).toBe(1)

  await criar(`/ordens/${ordem.id}/situacao`, { status: 'pronta' })
  expect((await chamar('GET', '/painel')).corpo.ordensEmAndamento).toBe(2)
  const entregue = await criar(`/ordens/${ordem.id}/entrega`, { vencimento: HOJE })
  expect(entregue).toMatchObject({ status: 'entregue', cobrancas: [{ status: 'aberta', vencimento: HOJE }] })
  expect((await listar('')).itens.map((o: any) => o.numero)).toEqual([2])
  expect((await listar('?situacao=entregue')).itens).toMatchObject([{ numero: 1, totalCentavos: 18_000 }])

  const { itens } = (await chamar('GET', '/cobrancas?q=sol')).corpo
  expect(itens).toMatchObject([
    { ordemNumero: 1, contratoNumero: null, competencia: null, clienteNome: 'Sol', totalCentavos: 18_000 },
  ])
  expect((await chamar('GET', '/painel')).corpo.financeiro.aReceberCentavos).toBe(18_000)

  const reaberta = await criar(`/ordens/${ordem.id}/reabertura`, {})
  expect(reaberta).toMatchObject({ status: 'pronta', cobrancas: [] })
  const pagamento = { data: HOJE, valorCentavos: 17_000, forma: 'dinheiro' }
  const paga = await criar(`/ordens/${ordem.id}/entrega`, { pagamento })
  expect(paga.cobrancas).toMatchObject([{ status: 'paga', pagamento }])
  expect((await chamar('GET', '/painel')).corpo.financeiro).toMatchObject({
    aReceberCentavos: 0,
    recebidoCentavos: 17_000,
  })
})

test('cancelar duas vezes ao mesmo tempo devolve as peças uma vez só', async () => {
  const { id } = await abrir()
  const produto = await toner()
  await preencher(id, produto.id, 2)
  const respostas = await Promise.all([1, 2, 3].map(() => chamar('POST', `/ordens/${id}/cancelamento`, {})))
  expect(respostas.map((r) => r.status).sort()).toEqual([200, 409, 409])
  expect(await saldo()).toBe(3)
  const soma = await db.prepare('SELECT sum(quantidade) n FROM movimentos_estoque').first()
  expect(soma.n).toBe(3)
})

test('entrega parcelada: uma cobrança por parcela, e reabrir desfaz todas', async () => {
  const { id } = await abrir()
  await preencher(id, (await toner()).id, 1)
  const entregar = () => criar(`/ordens/${id}/entrega`, { vencimento: HOJE, parcelas: 3 })
  expect((await entregar()).cobrancas.map((c: any) => c.totalCentavos)).toEqual([4334, 4333, 4333])
  expect((await chamar('GET', '/cobrancas?q=sol')).corpo.itens[0]).toMatchObject({
    ordemNumero: 1,
    parcela: 3,
  })
  expect((await criar(`/ordens/${id}/reabertura`, {})).cobrancas).toEqual([])
  const [primeira] = (await entregar()).cobrancas
  await criar(`/cobrancas/${primeira.id}/pagamento`, { data: HOJE, valorCentavos: 4334, forma: 'pix' })
  expect((await chamar('POST', `/ordens/${id}/reabertura`, {})).status).toBe(409)
})
