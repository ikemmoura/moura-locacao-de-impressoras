import { beforeEach, describe, expect, test } from 'vitest'
import { esquemaVenda } from '../../shared/contratos/venda'
import type { Pagamento } from '../../shared/dominio/pagamento'
import {
  ClientesEmMemoria,
  CobrancasEmMemoria,
  EstoqueEmMemoria,
  idsEmSequencia,
  usuarioCom,
  VendasEmMemoria,
} from './dubles'
import { ItensDoEstoque } from './itens'
import { CasosDeUsoVendas } from './vendas'

const HOJE = '2026-05-15'
const funcionario = usuarioCom('funcionario')
const TONER = '00000000-0000-4000-8000-000000000001'
const SOL = '00000000-0000-4000-8000-00000000000a'
const ANTIGO = '00000000-0000-4000-8000-00000000000b'
const pix: Pagamento = { data: HOJE, valorCentavos: 9000, forma: 'pix' }

let estoque: EstoqueEmMemoria
let cobrancas: CobrancasEmMemoria
let repositorio: VendasEmMemoria
let vendas: CasosDeUsoVendas
beforeEach(() => {
  estoque = new EstoqueEmMemoria()
  estoque.itens = [{ id: TONER, nome: 'Toner 26A', avisarEm: 0, precoCentavos: 5000, saldo: 3 }]
  cobrancas = new CobrancasEmMemoria()
  repositorio = new VendasEmMemoria(estoque, cobrancas)
  const clientes = new ClientesEmMemoria([
    { id: SOL, ativo: true },
    { id: ANTIGO, ativo: false },
  ] as ClientesEmMemoria['itens'])
  const [novoId, hoje] = [idsEmSequencia(), () => HOJE]
  vendas = new CasosDeUsoVendas(
    repositorio,
    clientes,
    new ItensDoEstoque(estoque, novoId, hoje),
    novoId,
    hoje,
  )
})
const itens = [{ produtoId: TONER, quantidade: 2, valorCentavos: 5000 }]
const vender = (parte: object = {}, ator = funcionario) =>
  vendas.registrar(ator, esquemaVenda.parse({ itens, descontoCentavos: 1000, pagamento: pix, ...parte }))
const saldo = () => estoque.itens[0]!.saldo

test('no balcão, sem cliente: baixa o estoque e já fica paga', async () => {
  const venda = await vender()
  expect(venda).toMatchObject({ numero: 1, clienteId: null, data: HOJE, cobrancas: [{ status: 'paga' }] })
  expect(venda.itens[0]!.descricao).toBe('Toner 26A')
  expect(saldo()).toBe(1)
  expect(estoque.registrados).toMatchObject([{ quantidade: -2, origem: 'Venda 1' }])
  expect(cobrancas.itens).toMatchObject([{ vendaId: venda.id, ordemId: null, totalCentavos: 9000 }])
  expect(repositorio.auditorias).toMatchObject([{ acao: 'criar', entidade: 'venda' }])
})
test('para pagar depois, exige um cliente ativo e o vencimento', async () => {
  const depois = { pagamento: null, vencimento: '2026-06-10' }
  await expect(vender(depois)).rejects.toMatchObject({ campo: 'clienteId' })
  await expect(vender({ ...depois, clienteId: ANTIGO })).rejects.toMatchObject({ campo: 'clienteId' })
  const semData = vender({ pagamento: null, clienteId: SOL })
  await expect(semData).rejects.toMatchObject({ campo: 'vencimento' })
  expect(saldo()).toBe(3)
  const { cobrancas: aReceber } = await vender({ ...depois, clienteId: SOL })
  expect(aReceber).toMatchObject([{ status: 'aberta', vencimento: '2026-06-10' }])
})
test('parcelada: uma cobrança por mês, que somam o total', async () => {
  const parcelada = { clienteId: SOL, pagamento: null, vencimento: '2026-05-31', parcelas: 7 }
  const venda = await vender(parcelada)
  expect(venda.cobrancas).toHaveLength(7)
  expect(cobrancas.itens.reduce((total, c) => total + c.totalCentavos, 0)).toBe(9000)
  expect(cobrancas.itens[1]).toMatchObject({ vencimento: '2026-06-30', parcela: 2, parcelas: 7 })
  expect(cobrancas.itens[1]!.itens).toMatchObject([
    { descricao: expect.stringMatching(/^Parcela 2 de 7, de um total de R\$\s90,00$/), valorCentavos: 1285 },
  ])
  await vendas.cancelar(funcionario, venda.id)
  expect(cobrancas.itens.every((c) => c.status === 'cancelada')).toBe(true)
})
test('só se parcela o que será pago depois, e com valor para tantas parcelas', async () => {
  await expect(vender({ parcelas: 2 })).rejects.toMatchObject({ campo: 'parcelas' })
  const quaseNada = { clienteId: SOL, pagamento: null, vencimento: HOJE, descontoCentavos: 9999, parcelas: 2 }
  await expect(vender(quaseNada)).rejects.toMatchObject({ campo: 'parcelas' })
  expect(esquemaVenda.safeParse({ itens, parcelas: 13 }).success).toBe(false)
})
test('nada é gravado se falta estoque ou o desconto passa do total', async () => {
  const demais = [{ ...itens[0], quantidade: 4 }]
  await expect(vender({ itens: demais })).rejects.toMatchObject({ campo: 'itens.0.quantidade' })
  await expect(vender({ descontoCentavos: 10_001 })).rejects.toMatchObject({ campo: 'descontoCentavos' })
  expect([repositorio.itens.length, cobrancas.itens.length, saldo()]).toEqual([0, 0, 3])
})
test('sem produtos, não há venda', () => {
  expect(esquemaVenda.safeParse({ itens: [] }).error!.issues[0]!.message).toBe('Adicione um produto')
})
test('desconto total não gera cobrança', async () => {
  expect((await vender({ descontoCentavos: 10_000 })).cobrancas).toEqual([])
})
test('lista com busca', async () => {
  await vendas.listar(funcionario, { busca: 'sol', pagina: 2 })
  expect(repositorio.filtros).toEqual([{ busca: 'sol', limite: 50, pular: 50 }])
})

describe('cancelar', () => {
  test('devolve os produtos e tira o valor das cobranças, mesmo já pago', async () => {
    const { id } = await vender()
    expect(await vendas.cancelar(funcionario, id)).toMatchObject({ canceladaEm: HOJE, cobrancas: [] })
    expect(saldo()).toBe(3)
    expect(cobrancas.itens).toMatchObject([{ status: 'cancelada', pagamento: null }])
    const { dados } = repositorio.auditorias.at(-1)!
    expect(dados).toMatchObject({ cobrancas: [{ pagamento: pix }] })
    await expect(vendas.cancelar(funcionario, id)).rejects.toThrow('já foi cancelada')
  })
  test('venda que não existe', async () => {
    await expect(vendas.cancelar(funcionario, 'x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
  })
})
