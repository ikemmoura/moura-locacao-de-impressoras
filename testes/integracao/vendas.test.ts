import { expect, test } from 'vitest'
import { hojeNoBrasil } from '../../shared/dominio/data'
import { chamar, db } from './preparo'

const HOJE = hojeNoBrasil()

async function criar(rota: string, corpo: unknown) {
  const r = await chamar('POST', rota, corpo)
  expect(r.corpo.erro).toBeUndefined()
  return r.corpo
}
const toner = () => criar('/estoque', { nome: 'Toner 26A', saldo: 3, precoCentavos: 5000 })
const pix = (valorCentavos: number) => ({ data: HOJE, valorCentavos, forma: 'pix' })
const vender = (produtoId: string, parte: object = {}) => ({
  itens: [{ produtoId, quantidade: 1, valorCentavos: 5000 }],
  pagamento: pix(5000),
  ...parte,
})
const obter = async (rota: string) => (await chamar('GET', rota)).corpo
const saldo = async () => (await obter('/estoque')).itens[0].saldo

test('balcão: baixa o estoque, entra no recebido e aparece nas buscas', async () => {
  const produto = await toner()
  expect(produto.precoCentavos).toBe(5000)
  const venda = await criar('/vendas', vender(produto.id))
  expect(venda).toMatchObject({ numero: 1, cliente: null, cobrancas: [{ status: 'paga' }] })
  expect(await saldo()).toBe(2)
  const [saida] = await obter(`/estoque/${produto.id}/movimentos`)
  expect(saida).toMatchObject({ quantidade: -1, origem: 'Venda 1' })
  expect((await obter('/painel')).financeiro.recebidoCentavos).toBe(5000)
  for (const q of ['balcão', 'toner', '1'])
    expect((await obter(`/vendas?q=${encodeURIComponent(q)}`)).itens).toMatchObject([
      {
        clienteNome: 'Balcão',
        descricao: '1x Toner 26A',
        totalCentavos: 5000,
        andamento: { status: 'paga' },
      },
    ])
  expect((await obter('/vendas?q=outro')).total).toBe(0)
  expect((await obter('/cobrancas?q=balcao')).itens).toMatchObject([
    { vendaNumero: 1, clienteNome: 'Balcão', ordemNumero: null, contratoNumero: null },
  ])
})

test('a prazo fica a receber do cliente; cancelar desfaz tudo', async () => {
  const produto = await toner()
  const cliente = await criar('/clientes', { tipo: 'PJ', nome: 'Sol', contatos: [], enderecos: [] })
  const semCliente = vender(produto.id, { pagamento: null, vencimento: HOJE })
  expect((await chamar('POST', '/vendas', semCliente)).corpo.campo).toBe('clienteId')
  const aPrazo = { ...semCliente, clienteId: cliente.id, descontoCentavos: 500 }
  const { id } = await criar('/vendas', aPrazo)
  expect((await obter('/painel')).financeiro.aReceberCentavos).toBe(4500)
  expect((await obter('/cobrancas?q=sol')).itens).toMatchObject([{ vendaNumero: 1, clienteNome: 'Sol' }])

  const cancelar = () => chamar('POST', `/vendas/${id}/cancelamento`, {})
  const respostas = await Promise.all([cancelar(), cancelar(), cancelar()])
  expect(respostas.map((r) => r.status).sort()).toEqual([200, 409, 409])
  expect(await saldo()).toBe(3)
  expect((await db.prepare('SELECT sum(quantidade) n FROM movimentos_estoque').first()).n).toBe(3)
  expect((await obter('/painel')).financeiro.aReceberCentavos).toBe(0)
  expect((await obter('/vendas')).itens).toMatchObject([{ canceladaEm: HOJE, andamento: null }])
})

test('parcelada: recebe uma parcela por vez', async () => {
  const produto = await toner()
  const cliente = await criar('/clientes', { tipo: 'PJ', nome: 'Sol', contatos: [], enderecos: [] })
  const aPrazo = { pagamento: null, vencimento: HOJE, parcelas: 3, clienteId: cliente.id }
  const { id, cobrancas } = await criar('/vendas', vender(produto.id, aPrazo))
  expect(cobrancas.map((c: any) => [c.parcela, c.totalCentavos])).toEqual([
    [1, 1668],
    [2, 1666],
    [3, 1666],
  ])
  await chamar('POST', `/cobrancas/${cobrancas[0].id}/pagamento`, pix(1668))
  expect((await obter('/vendas')).itens).toMatchObject([
    { totalCentavos: 5000, andamento: { status: 'aberta', pagas: 1, parcelas: 3 } },
  ])
  expect((await obter('/painel')).financeiro).toMatchObject({
    recebidoCentavos: 1668,
    aReceberCentavos: 3332,
  })
  expect((await obter('/cobrancas?q=sol')).itens[0]).toMatchObject({ parcela: 3, parcelas: 3 })
  await criar(`/vendas/${id}/cancelamento`, {})
  expect((await obter('/painel')).financeiro).toMatchObject({ recebidoCentavos: 0, aReceberCentavos: 0 })
})

test('duas vendas ao mesmo tempo nunca vendem o mesmo produto', async () => {
  const produto = await toner()
  const tudo = vender(produto.id, {
    itens: [{ produtoId: produto.id, quantidade: 3, valorCentavos: 5000 }],
    pagamento: pix(15_000),
  })
  const respostas = await Promise.all([1, 2, 3].map(() => chamar('POST', '/vendas', tudo)))
  expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409])
  expect([await saldo(), (await obter('/vendas')).total]).toEqual([0, 1])
})
