import { describe, expect, test } from 'vitest'
import {
  competenciasALancar,
  contaDaDespesa,
  descreverPrazo,
  FORA_DO_PERIODO,
  inicioSugerido,
  mereceEmail,
  sincronizarConta,
  vigenteEm,
  type DespesaFixa,
} from './despesa'

const aluguel: DespesaFixa = {
  id: 'd1',
  descricao: 'Aluguel da loja',
  categoria: 'aluguel',
  fornecedor: 'Imobiliária',
  valorCentavos: 200_000,
  valorVaria: false,
  diaVencimento: 31,
  inicio: '2026-02',
  fim: null,
  ativa: true,
  observacoes: null,
}

test('vigência: dentro do período e ativa', () => {
  expect(vigenteEm(aluguel, '2026-01')).toBe(false)
  expect(vigenteEm(aluguel, '2026-02')).toBe(true)
  expect(vigenteEm({ ...aluguel, fim: '2026-03' }, '2026-03')).toBe(true)
  expect(vigenteEm({ ...aluguel, fim: '2026-03' }, '2026-04')).toBe(false)
  expect(vigenteEm({ ...aluguel, ativa: false }, '2026-05')).toBe(false)
})
test('lança o mês atual e o próximo, inclusive na virada do ano', () => {
  expect(competenciasALancar('2026-12-30')).toEqual(['2026-12', '2027-01'])
})
test('sugere começar no mês que vem se o dia já passou', () => {
  expect(inicioSugerido(10, '2026-05-11')).toBe('2026-06')
  expect(inicioSugerido(11, '2026-05-11')).toBe('2026-05')
})
test('conta copia a despesa e vence no último dia em mês curto', () => {
  expect(contaDaDespesa(aluguel, '2026-02', 'c1')).toMatchObject({
    id: 'c1',
    despesaFixaId: 'd1',
    competencia: '2026-02',
    vencimento: '2026-02-28',
    valorCentavos: 200_000,
    status: 'aberta',
  })
})

describe('mudança na despesa fixa', () => {
  const hoje = '2026-05-10'
  const conta = contaDaDespesa(aluguel, '2026-05', 'c1')
  const nova = { ...aluguel, valorCentavos: 220_000, diaVencimento: 20 }
  test('atualiza a conta que ainda não venceu', () => {
    expect(sincronizarConta(conta, nova, hoje)).toMatchObject({
      id: 'c1',
      valorCentavos: 220_000,
      vencimento: '2026-05-20',
    })
  })
  test('não toca em conta vencida, paga, conferida, avulsa ou cancelada por alguém', () => {
    const intocaveis = [
      { ...conta, vencimento: '2026-05-09' },
      { ...conta, status: 'paga' as const },
      { ...conta, ajustada: true },
      { ...conta, competencia: null },
      { ...conta, status: 'cancelada' as const, motivoCancelamento: 'Isento neste mês' },
    ]
    for (const c of intocaveis) expect(sincronizarConta(c, nova, hoje)).toBeUndefined()
  })
  test('desativar cancela a conta e reativar a traz de volta', () => {
    const cancelada = sincronizarConta(conta, { ...aluguel, ativa: false }, hoje)!
    expect(cancelada).toMatchObject({ status: 'cancelada', motivoCancelamento: FORA_DO_PERIODO })
    expect(sincronizarConta(cancelada, nova, hoje)).toMatchObject({
      status: 'aberta',
      motivoCancelamento: null,
    })
  })
})

test('e-mail 7 e 3 dias antes, no dia, e todo dia depois de vencida', () => {
  const dias = [8, 7, 6, 4, 3, 2, 1, 0]
  const comEmail = dias.filter((d) => mereceEmail(`2026-05-${10 + d}`, '2026-05-10'))
  expect(comEmail).toEqual([7, 3, 0])
  expect(mereceEmail('2026-05-09', '2026-05-10')).toBe(true)
  expect(mereceEmail('2026-04-01', '2026-05-10')).toBe(true)
})
test('descreve o prazo', () => {
  const prazo = (vencimento: string) => descreverPrazo(vencimento, '2026-05-10')
  expect(['2026-05-10', '2026-05-11', '2026-05-13', '2026-05-09', '2026-05-05'].map(prazo)).toEqual([
    'Vence hoje',
    'Vence amanhã',
    'Vence em 3 dias',
    'Venceu ontem',
    'Venceu há 5 dias',
  ])
})
