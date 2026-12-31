import { beforeEach, expect, test } from 'vitest'
import type { ContratoACobrar } from '../../shared/dominio/cobranca'
import { CasosDeUsoCobrancas } from './cobrancas'
import { CobrancasEmMemoria, idsEmSequencia, LeiturasEmMemoria, usuarioCom } from './dubles'

const ator = usuarioCom('financeiro')
const contrato = (id: string, comImpressora = true): ContratoACobrar => ({
  id,
  numero: 7,
  clienteId: 'x',
  clienteNome: 'Sol',
  inicio: '2026-01-01',
  vigenciaAte: null,
  primeiraCompetencia: '2026-01',
  diaVencimento: 10,
  observacoes: null,
  ultimoReajuste: null,
  encerradoEm: null,
  instalacoes: comImpressora
    ? [
        {
          id: 'i',
          contratoId: id,
          impressoraId: 'p',
          setor: null,
          paginas: null,
          valorMensalCentavos: 30_000,
          instaladaEm: '2026-01-01',
          contadorInicial: 0,
          retiradaEm: null,
          contadorFinal: null,
          impressora: 'HP',
          numeroSerie: 'S1',
          leituraAnterior: 0,
          leituraAtual: null,
          competenciasCobradas: [],
        },
      ]
    : [],
})
const pagamento = { data: '2026-05-10', valorCentavos: 30_000, forma: 'pix' as const }

let repositorio: CobrancasEmMemoria
let leituras: LeiturasEmMemoria
let cobrancas: CasosDeUsoCobrancas
beforeEach(() => {
  repositorio = new CobrancasEmMemoria()
  repositorio.aCobrar = [contrato('a'), contrato('b', false)]
  leituras = new LeiturasEmMemoria()
  cobrancas = new CasosDeUsoCobrancas(repositorio, leituras, idsEmSequencia(), () => '2026-05-15')
})

test('gera só os contratos com algo a cobrar', async () => {
  expect(await cobrancas.gerar(ator, '2026-04')).toEqual({ geradas: 1 })
  expect(repositorio.itens[0]).toMatchObject({
    status: 'aberta',
    totalCentavos: 30_000,
    vencimento: '2026-05-10',
  })
})
test('o que está pronto é cobrado sem esperar o contador que falta', async () => {
  const c = contrato('a')
  const pronta = { ...c.instalacoes[0]!, paginas: { franquia: 0, preco: 100 }, leituraAtual: 10 }
  const semLeitura = { ...pronta, id: 'i2', numeroSerie: 'S2', leituraAtual: null }
  repositorio.aCobrar = [{ ...c, primeiraCompetencia: '2026-04', instalacoes: [pronta, semLeitura] }]
  const leitura = {
    instalacaoId: 'i2',
    clienteNome: 'Sol',
    impressora: 'HP',
    numeroSerie: 'S2',
    setor: null,
    anterior: 0,
    atual: null,
    cobrada: false,
  }
  leituras.lista = [leitura]
  expect(await cobrancas.doMes(ator, '2026-04')).toMatchObject([
    {
      contratoId: 'a',
      impressoras: [
        { numeroSerie: 'S1', motivo: null, leitura: null },
        { numeroSerie: 'S2', motivo: 'Falta o contador', itens: [], leitura },
      ],
      cobrancas: [],
    },
  ])
  expect(await cobrancas.gerar(ator, '2026-04')).toEqual({ geradas: 1 })
  expect(repositorio.itens[0]).toMatchObject({ instalacaoIds: ['i'], totalCentavos: 30_010 })
})
test('o mês traz os clientes em ordem alfabética, com as cobranças não canceladas', async () => {
  repositorio.aCobrar = [contrato('a'), { ...contrato('b'), clienteNome: 'Água' }]
  await cobrancas.gerar(ator, '2026-04')
  await cobrancas.cancelar(ator, repositorio.itens[0]!.id, 'erro')
  const mes = await cobrancas.doMes(ator, '2026-04')
  expect(mes.map((c) => [c.clienteNome, c.cobrancas.length])).toEqual([
    ['Água', 1],
    ['Sol', 0],
  ])
})
test('não gera mês futuro nem grava sem cobranças', async () => {
  await expect(cobrancas.gerar(ator, '2026-06')).rejects.toMatchObject({ tipo: 'invalido' })
  repositorio.aCobrar = []
  expect(await cobrancas.gerar(ator, '2026-04')).toEqual({ geradas: 0 })
  expect(repositorio.auditorias).toEqual([])
})
test('ciclo: receber, reabrir e cancelar, cada um no seu momento', async () => {
  await cobrancas.gerar(ator, '2026-04')
  const { id } = repositorio.itens[0]!
  await expect(cobrancas.receber(ator, id, { ...pagamento, data: '2026-05-16' })).rejects.toMatchObject({
    campo: 'data',
  })
  expect(await cobrancas.receber(ator, id, pagamento)).toMatchObject({ status: 'paga', pagamento })
  await expect(cobrancas.receber(ator, id, pagamento)).rejects.toMatchObject({ tipo: 'conflito' })
  await expect(cobrancas.cancelar(ator, id, 'erro')).rejects.toMatchObject({ tipo: 'conflito' })
  expect(await cobrancas.reabrir(ator, id)).toMatchObject({ status: 'aberta', pagamento: null })
  expect(await cobrancas.cancelar(ator, id, 'erro')).toMatchObject({
    status: 'cancelada',
    motivoCancelamento: 'erro',
  })
  expect(repositorio.auditorias.map((a) => a.acao)).toEqual(['criar', 'receber', 'reabrir', 'cancelar'])
})
test('listar informa a data de hoje, para achar as atrasadas', async () => {
  await cobrancas.listar(ator, { situacao: 'atrasada', pagina: 1 })
  expect(repositorio.filtros[0]).toMatchObject({ situacao: 'atrasada', hoje: '2026-05-15', pular: 0 })
})
test('técnico não acessa cobranças', async () => {
  const tecnico = usuarioCom('tecnico')
  await expect(cobrancas.listar(tecnico, { pagina: 1 })).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(cobrancas.doMes(tecnico, '2026-04')).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(cobrancas.gerar(tecnico, '2026-04')).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(cobrancas.buscar(tecnico, 'x')).rejects.toMatchObject({ tipo: 'sem-permissao' })
})
