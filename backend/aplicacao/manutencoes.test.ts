import { beforeEach, expect, test } from 'vitest'
import type { Produto } from '../../shared/dominio/estoque'
import type { Impressora } from '../../shared/dominio/impressora'
import {
  EstoqueEmMemoria,
  idsEmSequencia,
  ImpressorasEmMemoria,
  ManutencoesEmMemoria,
  usuarioCom,
} from './dubles'
import { CasosDeUsoEstoque } from './estoque'
import { CasosDeUsoManutencoes } from './manutencoes'

const HOJE = '2026-05-15'
const tecnico = usuarioCom('tecnico')
const rolo = { id: 'rolo', nome: 'Rolo', saldo: 5, custoCentavos: 4000 } as Produto
const conclusao = {
  concluidaEm: HOJE,
  solucao: 'Trocado o rolo',
  custoServicoCentavos: 5000,
  destino: 'disponivel',
} as const

let impressoras: ImpressorasEmMemoria
let estoque: EstoqueEmMemoria
let manutencoes: ManutencoesEmMemoria
let casos: CasosDeUsoManutencoes
beforeEach(() => {
  impressoras = new ImpressorasEmMemoria([
    { id: 'parada', status: 'disponivel' },
    { id: 'no-cliente', status: 'locada' },
    { id: 'velha', status: 'baixada' },
  ] as Impressora[])
  estoque = new EstoqueEmMemoria([rolo])
  manutencoes = new ManutencoesEmMemoria(impressoras, estoque)
  manutencoes.instaladas = { 'no-cliente': 'instalacao-1' }
  const novoId = idsEmSequencia()
  const doEstoque = new CasosDeUsoEstoque(estoque, impressoras, novoId, () => HOJE)
  casos = new CasosDeUsoManutencoes(manutencoes, impressoras, doEstoque, novoId, () => HOJE)
})
const abrir = (impressoraId = 'parada', abertaEm = '2026-05-10') =>
  casos.abrir(tecnico, { impressoraId, problema: 'Atolando papel', abertaEm })
const usar = (id: string, quantidade: number) =>
  casos.usarPeca(tecnico, id, { produtoId: 'rolo', quantidade })
const statusDa = (id: string) => impressoras.itens.find((i) => i.id === id)!.status

test('impressora parada vai para manutenção e volta ao concluir', async () => {
  const { id, numero, instalacaoId } = await abrir()
  expect([numero, instalacaoId, statusDa('parada')]).toEqual([1, null, 'manutencao'])
  const pronta = await casos.concluir(tecnico, id, conclusao)
  expect(pronta).toMatchObject({ status: 'concluida', conclusao: { solucao: 'Trocado o rolo' } })
  expect(statusDa('parada')).toBe('disponivel')
  expect(manutencoes.auditorias.map((a) => a.acao)).toEqual(['criar', 'concluir'])
})
test('sem conserto, a impressora é baixada', async () => {
  const { id } = await abrir()
  await casos.concluir(tecnico, id, { ...conclusao, destino: 'baixada' })
  expect(statusDa('parada')).toBe('baixada')
})
test('impressora com o cliente continua locada, e o chamado guarda a instalação', async () => {
  const { id, instalacaoId } = await abrir('no-cliente')
  expect([instalacaoId, statusDa('no-cliente')]).toEqual(['instalacao-1', 'locada'])
  await casos.concluir(tecnico, id, conclusao)
  expect(statusDa('no-cliente')).toBe('locada')
})
test('peças saem do estoque, entram no custo e podem voltar', async () => {
  const { id } = await abrir()
  const comPecas = await usar(id, 2)
  expect(comPecas).toMatchObject({ custoPecasCentavos: 8000, pecas: [{ quantidade: 2 }] })
  expect(estoque.itens[0]!.saldo).toBe(3)
  expect(estoque.registrados[0]).toMatchObject({ impressoraId: 'parada', manutencaoId: id })
  expect(await casos.concluir(tecnico, id, conclusao)).toMatchObject({ custoDaImpressoraCentavos: 13_000 })
  await expect(usar(id, 1)).rejects.toMatchObject({ tipo: 'conflito' })

  await casos.reabrir(tecnico, id)
  const semPecas = await casos.devolverPeca(tecnico, id, comPecas.pecas[0]!.movimentoId)
  expect([semPecas.pecas, estoque.itens[0]!.saldo]).toEqual([[], 5])
})
test('cancelar exige devolver as peças antes', async () => {
  const { id } = await abrir()
  const { pecas } = await usar(id, 1)
  await expect(casos.cancelar(tecnico, id, 'Engano')).rejects.toMatchObject({ tipo: 'conflito' })
  await casos.devolverPeca(tecnico, id, pecas[0]!.movimentoId)
  const cancelada = await casos.cancelar(tecnico, id, 'Engano')
  expect(cancelada).toMatchObject({ status: 'cancelada', motivoCancelamento: 'Engano' })
  expect(statusDa('parada')).toBe('disponivel')
  await expect(casos.reabrir(tecnico, id)).rejects.toMatchObject({ tipo: 'conflito' })
})
test('reabrir devolve a impressora para manutenção e guarda o que foi digitado', async () => {
  const { id } = await abrir()
  await casos.concluir(tecnico, id, conclusao)
  const reaberta = await casos.reabrir(tecnico, id)
  expect(reaberta).toMatchObject({ status: 'aberta', conclusao: { custoServicoCentavos: 5000 } })
  expect(statusDa('parada')).toBe('manutencao')
})
test('recusa impressora baixada ou inexistente e datas impossíveis', async () => {
  await expect(abrir('velha')).rejects.toMatchObject({ campo: 'impressoraId' })
  await expect(abrir('x')).rejects.toMatchObject({ campo: 'impressoraId' })
  await expect(abrir('parada', '2026-05-16')).rejects.toMatchObject({ campo: 'abertaEm' })
  const { id } = await abrir()
  const concluir = (concluidaEm: string) => casos.concluir(tecnico, id, { ...conclusao, concluidaEm })
  await expect(concluir('2026-05-16')).rejects.toMatchObject({ campo: 'concluidaEm' })
  await expect(concluir('2026-05-09')).rejects.toMatchObject({ campo: 'concluidaEm' })
})
test('lista com filtro e chamado inexistente', async () => {
  await casos.listar(tecnico, { status: 'aberta', busca: 'sol', pagina: 1 })
  expect(manutencoes.filtros).toMatchObject([{ status: 'aberta', busca: 'sol', pular: 0 }])
  await expect(casos.buscar(tecnico, 'x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
  await expect(casos.reabrir(tecnico, 'x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
