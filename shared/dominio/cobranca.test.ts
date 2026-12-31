import { describe, expect, test } from 'vitest'
import {
  calcularCobranca,
  somar,
  vencimentoDe,
  type ContratoACobrar,
  type InstalacaoACobrar,
} from './cobranca'
import { situacaoDe } from './pagamento'

const instalacao = (parte: Partial<InstalacaoACobrar> = {}): InstalacaoACobrar => ({
  id: 'i1',
  contratoId: 'c1',
  impressoraId: 'p1',
  enderecoId: null,
  setor: 'Educação',
  paginas: null,
  valorMensalCentavos: 30_000,
  instaladaEm: '2026-01-10',
  contadorInicial: { pb: 0, cor: 0 },
  retiradaEm: null,
  contadorFinal: null,
  impressora: 'HP M428',
  numeroSerie: 'S1',
  local: null,
  leituraAnterior: { pb: 1000, cor: 100 },
  leituraAtual: { pb: 4000, cor: 150 },
  ...parte,
})
const contrato = (parte: Partial<ContratoACobrar> = {}): ContratoACobrar => ({
  id: 'c1',
  numero: 1,
  clienteId: 'x',
  clienteNome: 'Sol',
  modalidade: 'fixo',
  inicio: '2026-01-10',
  vigenciaAte: null,
  primeiraCompetencia: '2026-01',
  diaVencimento: 10,
  observacoes: null,
  ultimoReajuste: null,
  encerradoEm: null,
  instalacoes: [instalacao()],
  competenciasCobradas: ['2026-02', '2026-03'],
  ...parte,
})
const paginas = { franquiaPb: 3000, franquiaCor: 100, precoPb: 800, precoCor: 5000 }
const comFranquia = (parte: Partial<InstalacaoACobrar> = {}) => instalacao({ paginas, ...parte })
const porPaginas = (parte: Partial<ContratoACobrar> = {}) =>
  contrato({ modalidade: 'paginas', instalacoes: [comFranquia()], ...parte })
const valores = (c: ContratoACobrar, mes: string) => {
  const r = calcularCobranca(c, mes)
  if ('pendencia' in r) throw new Error(r.pendencia)
  return r.itens.map((i) => i.valorCentavos)
}

describe('valor fixo', () => {
  test('mês inteiro cobra cada impressora pelo seu valor', () => {
    const c = contrato({ instalacoes: [instalacao(), instalacao({ id: 'i2', valorMensalCentavos: 18_050 })] })
    expect(valores(c, '2026-04')).toEqual([30_000, 18_050])
  })
  test('entrada no meio do mês é proporcional', () => {
    expect(
      calcularCobranca(contrato({ instalacoes: [instalacao({ instaladaEm: '2026-04-16' })] }), '2026-04'),
    ).toEqual({
      itens: [{ descricao: 'HP M428, série S1 (15 de 30 dias)', valorCentavos: 15_000, setor: 'Educação' }],
    })
  })
  test('troca no mesmo dia soma exatamente um mês', () => {
    const c = contrato({
      instalacoes: [
        instalacao({ retiradaEm: '2026-04-11' }),
        instalacao({ id: 'i2', instaladaEm: '2026-04-11' }),
      ],
    })
    expect(valores(c, '2026-04')).toEqual([10_000, 20_000])
  })
  test('retirada no dia 1º não cobra o mês novo', () => {
    const c = contrato({ instalacoes: [instalacao({ retiradaEm: '2026-04-01' })] })
    expect(valores(c, '2026-03')).toEqual([30_000])
    expect(calcularCobranca(c, '2026-04')).toHaveProperty('pendencia')
  })
})

describe('por páginas, com franquia mínima', () => {
  test('dentro da franquia cobra só o mínimo', () => {
    const c = porPaginas({ instalacoes: [comFranquia({ leituraAtual: { pb: 1500, cor: 200 } })] })
    expect(valores(c, '2026-04')).toEqual([30_000])
  })
  test('acima da franquia cobra só o excedente, com P&B e cor separados', () => {
    // 3.500 P&B: 500 × R$ 0,08. 150 coloridas: 50 × R$ 0,50.
    const c = porPaginas({ instalacoes: [comFranquia({ leituraAtual: { pb: 4500, cor: 250 } })] })
    const r = calcularCobranca(c, '2026-04')
    expect(r).toMatchObject({
      itens: [{ valorCentavos: 30_000 }, { valorCentavos: 4000 }, { valorCentavos: 2500 }],
    })
    expect('itens' in r && r.itens[1]!.descricao).toBe(
      'Série S1: 500 páginas P&B excedentes (3.500 impressas, 3.000 na franquia)',
    )
  })
  test('cada impressora tem o seu mínimo e a sua franquia, que não passam para as outras', () => {
    const doSetor = (id: string, setor: string, pb: number, parte = {}) =>
      comFranquia({
        id,
        numeroSerie: id,
        setor,
        leituraAnterior: { pb: 0, cor: 0 },
        leituraAtual: { pb, cor: 0 },
        ...parte,
      })
    const propria = { valorMensalCentavos: 10_000, paginas: { ...paginas, franquiaPb: 500, precoPb: 1000 } }
    const c = porPaginas({
      instalacoes: [doSetor('A', 'Educação', 100), doSetor('B', 'Saúde', 700, propria)],
    })
    const r = calcularCobranca(c, '2026-04')
    // B passou 200 páginas da franquia dela, mesmo com sobra em A: 200 × R$ 0,10.
    expect('itens' in r && r.itens.map((i) => [i.setor, i.valorCentavos])).toEqual([
      ['Educação', 30_000],
      ['Saúde', 10_000],
      ['Saúde', 2000],
    ])
  })
  test('troca de impressora: mínimo e franquia de cada uma são proporcionais aos dias', () => {
    const antiga = comFranquia({
      retiradaEm: '2026-04-11',
      contadorFinal: { pb: 2100, cor: 100 },
      leituraAtual: null,
    })
    const nova = comFranquia({
      id: 'i2',
      instaladaEm: '2026-04-11',
      leituraAnterior: { pb: 50, cor: 0 },
      leituraAtual: { pb: 1550, cor: 0 },
    })
    // Antiga: 10 dias, 1.100 impressas e 1.000 na franquia. Nova: 20 dias, 1.500 de 2.000.
    expect(valores(porPaginas({ instalacoes: [antiga, nova] }), '2026-04')).toEqual([10_000, 800, 20_000])
  })
  test('primeiro mês: mínimo e franquia proporcionais', () => {
    const c = porPaginas({
      inicio: '2026-04-16',
      primeiraCompetencia: '2026-04',
      instalacoes: [
        comFranquia({
          instaladaEm: '2026-04-16',
          leituraAnterior: { pb: 0, cor: 0 },
          leituraAtual: { pb: 1600, cor: 0 },
        }),
      ],
    })
    expect(valores(c, '2026-04')).toEqual([15_000, 800])
  })
  test('sem leitura ou sem o mês anterior cobrado, fica pendente', () => {
    const semLeitura = porPaginas({ instalacoes: [comFranquia({ leituraAtual: null })] })
    expect(calcularCobranca(semLeitura, '2026-04')).toEqual({ pendencia: 'Falta a leitura de: S1' })
    expect(calcularCobranca(porPaginas({ competenciasCobradas: [] }), '2026-04')).toEqual({
      pendencia: 'Gere antes a cobrança de 03/2026',
    })
  })
  test('contrato antigo não exige meses anteriores ao sistema', () => {
    const c = porPaginas({ competenciasCobradas: [], primeiraCompetencia: '2026-04' })
    expect(valores(c, '2026-04')).toEqual([30_000])
  })
})

test('valor zero vira pendência', () => {
  const c = contrato({ instalacoes: [instalacao({ valorMensalCentavos: 0 })] })
  expect(calcularCobranca(c, '2026-04')).toEqual({ pendencia: 'O valor calculado é zero' })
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
