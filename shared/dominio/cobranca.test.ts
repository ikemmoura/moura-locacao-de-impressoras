import { describe, expect, test } from 'vitest'
import {
  calcularCobranca,
  somar,
  vencimentoDe,
  type ContratoACobrar,
  type InstalacaoACobrar,
  descreverOrigem,
} from './cobranca'
import { situacaoDe } from './pagamento'

const instalacao = (parte: Partial<InstalacaoACobrar> = {}): InstalacaoACobrar => ({
  id: 'i1',
  contratoId: 'c1',
  impressoraId: 'p1',
  setor: 'Educação',
  paginas: null,
  valorMensalCentavos: 30_000,
  instaladaEm: '2026-01-10',
  contadorInicial: 0,
  retiradaEm: null,
  contadorFinal: null,
  impressora: 'HP M428',
  numeroSerie: 'S1',
  leituraAnterior: 1000,
  leituraAtual: 4000,
  competenciasCobradas: ['2026-02', '2026-03'],
  ...parte,
})
const contrato = (parte: Partial<ContratoACobrar> = {}): ContratoACobrar => ({
  id: 'c1',
  numero: 1,
  clienteId: 'x',
  clienteNome: 'Sol',
  inicio: '2026-01-10',
  vigenciaAte: null,
  primeiraCompetencia: '2026-01',
  diaVencimento: 10,
  observacoes: null,
  ultimoReajuste: null,
  encerradoEm: null,
  instalacoes: [instalacao()],
  ...parte,
})
const paginas = { franquia: 3000, preco: 800 }
const comFranquia = (parte: Partial<InstalacaoACobrar> = {}) => instalacao({ paginas, ...parte })
const porPaginas = (parte: Partial<ContratoACobrar> = {}) =>
  contrato({ instalacoes: [comFranquia()], ...parte })
const prontas = (c: ContratoACobrar, mes: string) => calcularCobranca(c, mes).filter((i) => !i.motivo)
const itens = (c: ContratoACobrar, mes: string) => prontas(c, mes).flatMap((i) => i.itens)
const valores = (c: ContratoACobrar, mes: string) => itens(c, mes).map((i) => i.valorCentavos)
const cobradas = (c: ContratoACobrar, mes: string) => prontas(c, mes).flatMap((i) => i.instalacaoIds)
const motivos = (c: ContratoACobrar, mes: string) =>
  calcularCobranca(c, mes).flatMap((i) => (i.motivo ? [[i.numeroSerie, i.motivo]] : []))

describe('valor fixo', () => {
  test('mês inteiro cobra cada impressora pelo seu valor', () => {
    const c = contrato({ instalacoes: [instalacao(), instalacao({ id: 'i2', valorMensalCentavos: 18_050 })] })
    expect(valores(c, '2026-04')).toEqual([30_000, 18_050])
  })
  test('entrada ou saída no meio do mês cobra o valor inteiro', () => {
    const entrou = instalacao({ instaladaEm: '2026-04-16' })
    const saiu = instalacao({ id: 'i2', setor: 'Saúde', retiradaEm: '2026-04-11' })
    expect(valores(contrato({ instalacoes: [entrou, saiu] }), '2026-04')).toEqual([30_000, 30_000])
  })
  test('troca no mesmo setor cobra só a que ficou, com o valor dela', () => {
    const c = contrato({
      instalacoes: [
        instalacao({ id: 'i2', numeroSerie: 'S2', instaladaEm: '2026-04-11', valorMensalCentavos: 35_000 }),
        instalacao({ retiradaEm: '2026-04-11' }),
      ],
    })
    expect(calcularCobranca(c, '2026-04')).toEqual([
      {
        impressora: 'HP M428',
        numeroSerie: 'S2',
        setor: 'Educação',
        instalacaoIds: ['i1', 'i2'],
        itens: [
          { descricao: 'HP M428, série S2 (no lugar de S1)', valorCentavos: 35_000, setor: 'Educação' },
        ],
        motivo: null,
      },
    ])
  })
  test('já cobrada não volta; a instalada depois da cobrança entra', () => {
    const cobrada = instalacao({ competenciasCobradas: ['2026-04'] })
    const extra = instalacao({ id: 'i2', instaladaEm: '2026-04-20', competenciasCobradas: [] })
    expect(calcularCobranca(contrato({ instalacoes: [cobrada] }), '2026-04')).toEqual([])
    expect(cobradas(contrato({ instalacoes: [cobrada, extra] }), '2026-04')).toEqual(['i2'])
    const trocada = { ...cobrada, retiradaEm: '2026-04-20' }
    expect(valores(contrato({ instalacoes: [trocada, extra] }), '2026-04')).toEqual([])
  })
  test('retirada no dia 1º não cobra o mês novo', () => {
    const c = contrato({ instalacoes: [instalacao({ retiradaEm: '2026-04-01', competenciasCobradas: [] })] })
    expect(valores(c, '2026-03')).toEqual([30_000])
    expect(calcularCobranca(c, '2026-04')).toEqual([])
  })
})

describe('por páginas, com franquia mínima', () => {
  test('dentro da franquia cobra só o mínimo', () => {
    const c = porPaginas({ instalacoes: [comFranquia({ leituraAtual: 1500 })] })
    expect(valores(c, '2026-04')).toEqual([30_000])
  })
  test('acima da franquia cobra só o excedente', () => {
    // 3.500 impressas: 500 × R$ 0,08.
    const c = porPaginas({ instalacoes: [comFranquia({ leituraAtual: 4500 })] })
    expect(valores(c, '2026-04')).toEqual([30_000, 4000])
    expect(itens(c, '2026-04')[1]!.descricao).toBe(
      'Série S1: 500 páginas excedentes (3.500 impressas, 3.000 na franquia)',
    )
  })
  test('cada impressora tem o seu mínimo e a sua franquia, que não passam para as outras', () => {
    const doSetor = (id: string, setor: string, pb: number, parte = {}) =>
      comFranquia({
        id,
        numeroSerie: id,
        setor,
        leituraAnterior: 0,
        leituraAtual: pb,
        ...parte,
      })
    const propria = { valorMensalCentavos: 10_000, paginas: { franquia: 500, preco: 1000 } }
    const c = porPaginas({
      instalacoes: [doSetor('A', 'Educação', 100), doSetor('B', 'Saúde', 700, propria)],
    })
    // B passou 200 páginas da franquia dela, mesmo com sobra em A: 200 × R$ 0,10.
    expect(itens(c, '2026-04').map((i) => [i.setor, i.valorCentavos])).toEqual([
      ['Educação', 30_000],
      ['Saúde', 10_000],
      ['Saúde', 2000],
    ])
  })
  test('troca: um mínimo e uma franquia, com as páginas das duas somadas', () => {
    const antiga = comFranquia({
      retiradaEm: '2026-04-11',
      contadorFinal: 2100,
      leituraAtual: null,
    })
    const nova = comFranquia({
      id: 'i2',
      instaladaEm: '2026-04-11',
      leituraAnterior: 50,
      leituraAtual: 2050,
      competenciasCobradas: [],
    })
    // 1.100 + 2.000 impressas, 3.000 na franquia.
    expect(valores(porPaginas({ instalacoes: [antiga, nova] }), '2026-04')).toEqual([30_000, 800])
  })
  test('trocada depois da cobrança do mês, a nova é cobrada no mês seguinte', () => {
    const antiga = comFranquia({ retiradaEm: '2026-04-20', competenciasCobradas: ['2026-03', '2026-04'] })
    const nova = comFranquia({ id: 'i2', instaladaEm: '2026-04-20', competenciasCobradas: [] })
    const c = porPaginas({ instalacoes: [antiga, nova] })
    expect(valores(c, '2026-04')).toEqual([])
    expect([cobradas(c, '2026-05'), motivos(c, '2026-05')]).toEqual([['i2'], []])
  })
  test('primeiro mês: mínimo e franquia inteiros', () => {
    const c = porPaginas({
      primeiraCompetencia: '2026-04',
      instalacoes: [
        comFranquia({
          instaladaEm: '2026-04-16',
          leituraAnterior: 0,
          leituraAtual: 3100,
        }),
      ],
    })
    expect(valores(c, '2026-04')).toEqual([30_000, 800])
  })
  test('cobra as que têm leitura e lista as que faltam', () => {
    const c = porPaginas({
      instalacoes: [
        comFranquia(),
        comFranquia({ id: 'i2', numeroSerie: 'S2', setor: 'Saúde', leituraAtual: null }),
        comFranquia({ id: 'i3', numeroSerie: 'S3', competenciasCobradas: [] }),
      ],
    })
    expect(cobradas(c, '2026-04')).toEqual(['i1'])
    expect(motivos(c, '2026-04')).toEqual([
      ['S2', 'Falta o contador'],
      ['S3', 'Gere antes a cobrança de 03/2026'],
    ])
  })
  test('contrato antigo não exige meses anteriores ao sistema', () => {
    const instalacoes = [comFranquia({ competenciasCobradas: [] })]
    expect(valores(porPaginas({ instalacoes, primeiraCompetencia: '2026-04' }), '2026-04')).toEqual([30_000])
  })
})

describe('valor fixo e por páginas no mesmo contrato', () => {
  const fixa = instalacao({ id: 'i2', numeroSerie: 'S2', leituraAtual: null })
  test('cada impressora segue a sua regra; só a de páginas precisa de leitura', () => {
    const lida = comFranquia({ leituraAtual: 4500 })
    expect(valores(contrato({ instalacoes: [lida, fixa] }), '2026-04')).toEqual([30_000, 4000, 30_000])
    const semLeitura = comFranquia({ leituraAtual: null })
    const misto = contrato({ instalacoes: [semLeitura, fixa] })
    expect(cobradas(misto, '2026-04')).toEqual(['i2'])
    expect(motivos(misto, '2026-04')).toEqual([['S1', 'Falta o contador']])
  })
  test('troca de fixa por uma de páginas: as páginas da fixa não contam', () => {
    const saiu = { ...fixa, retiradaEm: '2026-04-11', contadorFinal: 90_000 }
    const entrou = comFranquia({ instaladaEm: '2026-04-11', leituraAnterior: 0, leituraAtual: 3100 })
    expect(valores(contrato({ instalacoes: [saiu, entrou] }), '2026-04')).toEqual([30_000, 800])
  })
})

test('contrato que soma zero não é cobrado', () => {
  const c = contrato({ instalacoes: [instalacao({ valorMensalCentavos: 0 })] })
  expect(motivos(c, '2026-04')).toEqual([['S1', 'O valor calculado é zero']])
})
test('vencimento cai no mês seguinte e respeita meses curtos', () => {
  expect(vencimentoDe('2026-12', 10)).toBe('2027-01-10')
  expect(vencimentoDe('2026-01', 31)).toBe('2026-02-28')
})
test('atrasada só depois do vencimento, e só se estiver aberta', () => {
  const c = { status: 'aberta' as const, vencimento: '2026-04-10' }
  expect(situacaoDe(c, '2026-04-10')).toBe('aberta')
  expect(situacaoDe(c, '2026-04-11')).toBe('atrasada')
  expect(situacaoDe({ ...c, status: 'paga' }, '2026-04-11')).toBe('paga')
  expect(somar([])).toBe(0)
})

test('a cobrança diz de onde veio', () => {
  const nenhuma = {
    competencia: null,
    contratoNumero: null,
    ordemNumero: null,
    vendaNumero: null,
    parcela: 1,
    parcelas: 1,
  }
  expect(descreverOrigem({ ...nenhuma, competencia: '2026-04', contratoNumero: 7 })).toBe(
    '04/2026, contrato 7',
  )
  expect(descreverOrigem({ ...nenhuma, ordemNumero: 12 })).toBe('Ordem de serviço 12')
  expect(descreverOrigem({ ...nenhuma, ordemNumero: 12, parcela: 1, parcelas: 2 })).toBe(
    'Ordem de serviço 12, parcela 1 de 2',
  )
  expect(descreverOrigem({ ...nenhuma, vendaNumero: 5 })).toBe('Venda 5')
  expect(descreverOrigem({ ...nenhuma, vendaNumero: 5, parcela: 2, parcelas: 3 })).toBe(
    'Venda 5, parcela 2 de 3',
  )
})
