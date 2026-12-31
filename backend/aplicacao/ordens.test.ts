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
const tecnico = usuarioCom('tecnico')
const financeiro = usuarioCom('financeiro')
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
  id = (await ordens.abrir(tecnico, { ...recepcao, clienteId: 'sol' })).id
})
const usar = (quantidade: number, produtoId = TONER, maoDeObraCentavos = 8000) => {
  const pecas = quantidade ? [{ produtoId, quantidade, valorCentavos: 5000 }] : []
  const dados = esquemaOrdem.parse({ ...recepcao, servico: 'Limpeza', maoDeObraCentavos, pecas })
  return ordens.alterar(tecnico, id, dados)
}
const saldo = () => estoque.itens[0]!.saldo

test('o técnico abre a ordem para um cliente ativo', async () => {
  expect(await ordens.buscar(tecnico, id)).toMatchObject({ numero: 1, status: 'aberta', abertaEm: HOJE })
  expect(repositorio.auditorias).toMatchObject([{ acao: 'criar', entidade: 'ordem', entidadeId: id }])
  const inativo = ordens.abrir(tecnico, { ...recepcao, clienteId: 'antigo' })
  await expect(inativo).rejects.toMatchObject({ campo: 'clienteId' })
  await expect(ordens.buscar(tecnico, 'x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
test('lista as em andamento, com busca', async () => {
  await ordens.listar(tecnico, { busca: 'hp', situacao: 'andamento', pagina: 1 })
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
    expect((await ordens.cancelar(tecnico, id)).status).toBe('cancelada')
    expect(saldo()).toBe(3)
    await expect(usar(1)).rejects.toThrow('já foi cancelada')
    await expect(ordens.cancelar(tecnico, id)).rejects.toMatchObject({ tipo: 'conflito' })
  })
  test('produto excluído do estoque não impede salvar nem cancelar', async () => {
    await usar(2)
    estoque.itens = []
    expect((await usar(2)).pecas[0]!.descricao).toBe('Toner 26A')
    expect((await ordens.cancelar(tecnico, id)).status).toBe('cancelada')
  })
})

describe('entregar', () => {
  test('cria a cobrança a receber, com os itens', async () => {
    await usar(1)
    await ordens.mudarSituacao(tecnico, id, 'pronta')
    const entregue = await ordens.entregar(tecnico, id, { vencimento: '2026-06-10', pagamento: null })
    expect(entregue).toMatchObject({ status: 'entregue', entregueEm: HOJE, cobranca: { status: 'aberta' } })
    expect(cobrancas.itens).toMatchObject([
      { ordemId: id, contratoId: null, vencimento: '2026-06-10', totalCentavos: 13_000 },
    ])
    expect(cobrancas.itens[0]!.itens).toHaveLength(2)
  })
  test('pago na hora, só por quem cuida das cobranças', async () => {
    await usar(1)
    const entrega = { vencimento: null, pagamento: pix }
    await expect(ordens.entregar(tecnico, id, entrega)).rejects.toMatchObject({ tipo: 'sem-permissao' })
    const futuro = { vencimento: null, pagamento: { ...pix, data: '2026-05-16' } }
    await expect(ordens.entregar(financeiro, id, futuro)).rejects.toMatchObject({ campo: 'data' })
    const { cobranca } = await ordens.entregar(financeiro, id, entrega)
    expect(cobranca).toMatchObject({ status: 'paga', pagamento: pix })
  })
  test('com valor, exige o vencimento; sem valor, não cobra', async () => {
    await usar(1)
    const nada = { vencimento: null, pagamento: null }
    await expect(ordens.entregar(tecnico, id, nada)).rejects.toMatchObject({ campo: 'vencimento' })
    await usar(0, TONER, 0)
    expect((await ordens.entregar(tecnico, id, nada)).cobranca).toBeNull()
  })
})

describe('reabrir', () => {
  test('desfaz a cobrança a receber', async () => {
    await usar(1)
    await expect(ordens.reabrir(financeiro, id)).rejects.toThrow('Só é possível reabrir')
    await ordens.entregar(tecnico, id, { vencimento: HOJE, pagamento: null })
    await expect(ordens.reabrir(tecnico, id)).rejects.toMatchObject({ tipo: 'sem-permissao' })
    const reaberta = await ordens.reabrir(financeiro, id)
    expect(reaberta).toMatchObject({ status: 'pronta', entregueEm: null, cobranca: null })
    expect(cobrancas.itens[0]!.status).toBe('cancelada')
  })
  test('depois de recebida, só desfazendo o recebimento', async () => {
    await usar(1)
    await ordens.entregar(financeiro, id, { vencimento: null, pagamento: pix })
    await expect(ordens.reabrir(financeiro, id)).rejects.toThrow('já foi recebido')
  })
})
