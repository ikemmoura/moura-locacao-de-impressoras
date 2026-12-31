import { beforeEach, expect, test } from 'vitest'
import type { ContratoACobrar } from '../../shared/dominio/cobranca'
import { CasosDeUsoCobrancas } from './cobrancas'
import { CobrancasEmMemoria, idsEmSequencia, usuarioCom } from './dubles'

const ator = usuarioCom('financeiro')
const contrato = (id: string, comImpressora = true): ContratoACobrar => ({
  id,
  numero: 7,
  clienteId: 'x',
  clienteNome: 'Sol',
  modalidade: 'fixo',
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
          enderecoId: null,
          setor: null,
          paginas: null,
          valorMensalCentavos: 30_000,
          instaladaEm: '2026-01-01',
          contadorInicial: { pb: 0, cor: 0 },
          retiradaEm: null,
          contadorFinal: null,
          impressora: 'HP',
          numeroSerie: 'S1',
          local: null,
          leituraAnterior: { pb: 0, cor: 0 },
          leituraAtual: null,
          competenciasCobradas: [],
        },
      ]
    : [],
})
const pagamento = { data: '2026-05-10', valorCentavos: 30_000, forma: 'pix' as const }

let repositorio: CobrancasEmMemoria
let cobrancas: CasosDeUsoCobrancas
beforeEach(() => {
  repositorio = new CobrancasEmMemoria()
  repositorio.aCobrar = [contrato('a'), contrato('b', false)]
  cobrancas = new CasosDeUsoCobrancas(repositorio, idsEmSequencia(), () => '2026-05-15')
})

test('gera o que dá e explica o que ficou pendente', async () => {
  expect(await cobrancas.gerar(ator, '2026-04')).toEqual({
    geradas: 1,
    pendencias: [
      {
        contratoId: 'b',
        contratoNumero: 7,
        clienteNome: 'Sol',
        motivo: 'Nenhuma impressora instalada neste mês',
        faltaLeitura: false,
        impressoras: [],
      },
    ],
  })
  expect(repositorio.itens[0]).toMatchObject({
    status: 'aberta',
    totalCentavos: 30_000,
    vencimento: '2026-05-10',
  })
})
test('contrato com impressora sem leitura é cobrado em parte, com a pendência', async () => {
  const c = contrato('a')
  const pronta = {
    ...c.instalacoes[0]!,
    paginas: { franquiaPb: 0, franquiaCor: 0, precoPb: 100, precoCor: 0 },
    leituraAtual: { pb: 10, cor: 0 },
  }
  const semLeitura = { ...pronta, id: 'i2', numeroSerie: 'S2', leituraAtual: null }
  const primeiraCompetencia = '2026-04'
  repositorio.aCobrar = [
    { ...c, modalidade: 'paginas', primeiraCompetencia, instalacoes: [pronta, semLeitura] },
  ]
  expect(await cobrancas.gerar(ator, '2026-04')).toMatchObject({
    geradas: 1,
    pendencias: [{ contratoId: 'a', faltaLeitura: true, impressoras: [{ numeroSerie: 'S2' }] }],
  })
  expect(repositorio.itens[0]).toMatchObject({ instalacaoIds: ['i'], totalCentavos: 30_010 })
})
test('não gera mês futuro nem grava sem cobranças', async () => {
  await expect(cobrancas.gerar(ator, '2026-06')).rejects.toMatchObject({ tipo: 'invalido' })
  repositorio.aCobrar = []
  expect(await cobrancas.gerar(ator, '2026-04')).toEqual({ geradas: 0, pendencias: [] })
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
  await expect(cobrancas.gerar(tecnico, '2026-04')).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(cobrancas.buscar(tecnico, 'x')).rejects.toMatchObject({ tipo: 'sem-permissao' })
})
