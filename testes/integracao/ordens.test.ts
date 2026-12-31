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
    cobranca: null,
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
  expect(entregue).toMatchObject({ status: 'entregue', cobranca: { status: 'aberta', vencimento: HOJE } })
  expect((await listar('')).itens.map((o: any) => o.numero)).toEqual([2])
  expect((await listar('?situacao=entregue')).itens).toMatchObject([{ numero: 1, totalCentavos: 18_000 }])

  const { itens } = (await chamar('GET', '/cobrancas?q=sol')).corpo
  expect(itens).toMatchObject([
    { ordemNumero: 1, contratoNumero: null, competencia: null, clienteNome: 'Sol', totalCentavos: 18_000 },
  ])
  expect((await chamar('GET', '/painel')).corpo.financeiro.aReceberCentavos).toBe(18_000)

  const reaberta = await criar(`/ordens/${ordem.id}/reabertura`, {})
  expect(reaberta).toMatchObject({ status: 'pronta', cobranca: null })
  const pagamento = { data: HOJE, valorCentavos: 17_000, forma: 'dinheiro' }
  const paga = await criar(`/ordens/${ordem.id}/entrega`, { pagamento })
  expect(paga.cobranca).toMatchObject({ status: 'paga', pagamento })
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

test('o técnico abre e entrega, mas não registra pagamento', async () => {
  const email = 'tec@x.com'
  await chamar('GET', '/eu')
  await criar('/usuarios', { email, nome: 'Téo', papel: 'tecnico' })
  const { clienteId } = await abrir()
  const nova = await chamar('POST', '/ordens', { ...recepcao, clienteId }, { email })
  expect(nova.status).toBe(201)
  const produto = await toner()
  await preencher(nova.corpo.id, produto.id, 1)
  const entregar = (corpo: object) => chamar('POST', `/ordens/${nova.corpo.id}/entrega`, corpo, { email })
  const pagamento = { data: HOJE, valorCentavos: 1, forma: 'pix' }
  expect((await entregar({ pagamento })).status).toBe(403)
  expect((await entregar({ vencimento: HOJE })).status).toBe(200)
})
