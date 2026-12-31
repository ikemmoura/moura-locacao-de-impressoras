import { beforeEach, describe, expect, test } from 'vitest'
import { esquemaOrdem } from '../../shared/contratos/ordem'
import type { Pagamento } from '../../shared/dominio/pagamento'
import {
  ClientesEmMemoria,
  CobrancasEmMemoria,
  EstoqueEmMemoria,
  idsEmSequencia,
  OrdensEmMemoria,
  usuarioCom,
} from './dubles'
import { ItensDoEstoque } from './itens'
import { CasosDeUsoOrdens } from './ordens'

const HOJE = '2026-05-15'
const funcionario = usuarioCom('funcionario')
const TONER = '00000000-0000-4000-8000-000000000001'
const ROLO = '00000000-0000-4000-8000-000000000002'
const recepcao = { equipamento: 'HP M402', numeroSerie: null, defeito: 'Não puxa papel', observacoes: null }
const pix: Pagamento = { data: HOJE, valorCentavos: 13_000, forma: 'pix' }

let estoque: EstoqueEmMemoria
let cobrancas: CobrancasEmMemoria
let repositorio: OrdensEmMemoria
let ordens: CasosDeUsoOrdens
let id: string
beforeEach(async () => {
  estoque = new EstoqueEmMemoria()
  estoque.itens = [
    { id: TONER, nome: 'Toner 26A', avisarEm: 0, precoCentavos: null, saldo: 3 },
    { id: ROLO, nome: 'Rolo', avisarEm: 0, precoCentavos: null, saldo: 0 },
  ]
  cobrancas = new CobrancasEmMemoria()
  repositorio = new OrdensEmMemoria(estoque, cobrancas)
  const clientes = new ClientesEmMemoria([
    { id: 'sol', ativo: true },
    { id: 'antigo', ativo: false },
  ] as ClientesEmMemoria['itens'])
  const [novoId, hoje] = [idsEmSequencia(), () => HOJE]
  const itens = new ItensDoEstoque(estoque, novoId, hoje)
  ordens = new CasosDeUsoOrdens(repositorio, clientes, itens, novoId, hoje)
  id = (await ordens.abrir(funcionario, { ...recepcao, clienteId: 'sol' })).id
})
const usar = (quantidade: number, produtoId = TONER, maoDeObraCentavos = 8000) => {
  const pecas = quantidade ? [{ produtoId, quantidade, valorCentavos: 5000 }] : []
  const dados = esquemaOrdem.parse({ ...recepcao, servico: 'Limpeza', maoDeObraCentavos, pecas })
  return ordens.alterar(funcionario, id, dados)
}
const saldo = () => estoque.itens[0]!.saldo

test('abre a ordem para um cliente ativo', async () => {
  expect(await ordens.buscar(funcionario, id)).toMatchObject({ numero: 1, status: 'aberta', abertaEm: HOJE })
  expect(repositorio.auditorias).toMatchObject([{ acao: 'criar', entidade: 'ordem', entidadeId: id }])
  const inativo = ordens.abrir(funcionario, { ...recepcao, clienteId: 'antigo' })
  await expect(inativo).rejects.toMatchObject({ campo: 'clienteId' })
  await expect(ordens.buscar(funcionario, 'x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
test('lista as em andamento, com busca', async () => {
  await ordens.listar(funcionario, { busca: 'hp', situacao: 'andamento', pagina: 1 })
  expect(repositorio.filtros).toEqual([{ busca: 'hp', situacao: 'andamento', limite: 50, pular: 0 }])
})

describe('peças', () => {
  test('saem do estoque ao salvar, e mudar a ordem move só a diferença', async () => {
    expect((await usar(2)).pecas).toEqual([
      { produtoId: TONER, descricao: 'Toner 26A', quantidade: 2, valorCentavos: 5000 },
    ])
    expect(saldo()).toBe(1)
    await usar(2)
    expect(estoque.registrados).toMatchObject([{ tipo: 'saida', quantidade: -2, origem: 'OS 1' }])
    await usar(1)
    expect(saldo()).toBe(2)
  })
  test('não usa mais do que há, contando o que a ordem já tirou', async () => {
    await usar(2)
    await usar(3)
    await expect(usar(4)).rejects.toMatchObject({ campo: 'pecas.0.quantidade' })
    await expect(usar(1, ROLO)).rejects.toThrow('Não há Rolo em estoque')
    const inexistente = '00000000-0000-4000-8000-000000000009'
    await expect(usar(1, inexistente)).rejects.toMatchObject({ campo: 'pecas.0.produtoId' })
    expect(saldo()).toBe(0)
  })
  test('voltam ao cancelar, e a ordem não muda mais', async () => {
    await usar(2)
    expect((await ordens.cancelar(funcionario, id)).status).toBe('cancelada')
    expect(saldo()).toBe(3)
    await expect(usar(1)).rejects.toThrow('já foi cancelada')
    await expect(ordens.cancelar(funcionario, id)).rejects.toMatchObject({ tipo: 'conflito' })
  })
  test('produto excluído do estoque não impede salvar nem cancelar', async () => {
    await usar(2)
    estoque.itens = []
    expect((await usar(2)).pecas[0]!.descricao).toBe('Toner 26A')
    expect((await ordens.cancelar(funcionario, id)).status).toBe('cancelada')
  })
})

describe('entregar', () => {
  test('cria a cobrança a receber, com os itens', async () => {
    await usar(1)
    await ordens.mudarSituacao(funcionario, id, 'pronta')
    const entregue = await ordens.entregar(funcionario, id, {
      vencimento: '2026-06-10',
      pagamento: null,
      parcelas: 1,
    })
    expect(entregue).toMatchObject({
      status: 'entregue',
      entregueEm: HOJE,
      cobrancas: [{ status: 'aberta' }],
    })
    expect(cobrancas.itens).toMatchObject([
      { ordemId: id, contratoId: null, vencimento: '2026-06-10', totalCentavos: 13_000 },
    ])
    expect(cobrancas.itens[0]!.itens).toHaveLength(2)
  })
  test('pago na hora', async () => {
    await usar(1)
    const entrega = { vencimento: null, pagamento: pix, parcelas: 1 }
    const futuro = { vencimento: null, pagamento: { ...pix, data: '2026-05-16' }, parcelas: 1 }
    await expect(ordens.entregar(funcionario, id, futuro)).rejects.toMatchObject({ campo: 'data' })
    const { cobrancas: pagas } = await ordens.entregar(funcionario, id, entrega)
    expect(pagas).toMatchObject([{ status: 'paga', pagamento: pix }])
  })
  test('parcelada: uma cobrança por mês; com uma já recebida, não reabre', async () => {
    await usar(1)
    const emTres = { vencimento: '2026-06-10', pagamento: null, parcelas: 3 }
    const { cobrancas: parcelas } = await ordens.entregar(funcionario, id, emTres)
    expect(parcelas.map((c) => [c.vencimento, c.totalCentavos])).toEqual([
      ['2026-06-10', 4334],
      ['2026-07-10', 4333],
      ['2026-08-10', 4333],
    ])
    cobrancas.itens[0]!.status = 'paga'
    await expect(ordens.reabrir(funcionario, id)).rejects.toThrow('já tem valor recebido')
    cobrancas.itens[0]!.status = 'aberta'
    expect((await ordens.reabrir(funcionario, id)).cobrancas).toEqual([])
    expect(cobrancas.itens.map((c) => c.status)).toEqual(['cancelada', 'cancelada', 'cancelada'])
  })
  test('com valor, exige o vencimento; sem valor, não cobra', async () => {
    await usar(1)
    const nada = { vencimento: null, pagamento: null, parcelas: 1 }
    await expect(ordens.entregar(funcionario, id, nada)).rejects.toMatchObject({ campo: 'vencimento' })
    await usar(0, TONER, 0)
    expect((await ordens.entregar(funcionario, id, nada)).cobrancas).toEqual([])
  })
})

describe('reabrir', () => {
  test('desfaz a cobrança a receber', async () => {
    await usar(1)
    await expect(ordens.reabrir(funcionario, id)).rejects.toThrow('Só é possível reabrir')
    await ordens.entregar(funcionario, id, { vencimento: HOJE, pagamento: null, parcelas: 1 })
    const reaberta = await ordens.reabrir(funcionario, id)
    expect(reaberta).toMatchObject({ status: 'pronta', entregueEm: null, cobrancas: [] })
    expect(cobrancas.itens[0]!.status).toBe('cancelada')
  })
  test('depois de recebida, só desfazendo o recebimento', async () => {
    await usar(1)
    await ordens.entregar(funcionario, id, { vencimento: null, pagamento: pix, parcelas: 1 })
    await expect(ordens.reabrir(funcionario, id)).rejects.toThrow('já tem valor recebido')
  })
})
