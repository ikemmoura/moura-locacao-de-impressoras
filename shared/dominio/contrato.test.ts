import { expect, test } from 'vitest'
import { cobrancasAfetadasPeloFim, proximoReajuste, reajustar, reajustarPaginas } from './contrato'
import { diasDoMes, hojeNoBrasil, somarDias, somarMeses, ultimoDia, umAnoDepois } from './data'
import { formatarPrecoPorPagina, lerPrecoPorPagina, valorDasPaginas } from './dinheiro'
import { contadorDePartida, descreverContador, vizinhas, type Leitura } from './leitura'

test('contas com datas', () => {
  expect(somarMeses('2026-12', 1)).toBe('2027-01')
  expect(somarMeses('2026-01', -1)).toBe('2025-12')
  expect(diasDoMes('2028-02')).toBe(29)
  expect(ultimoDia('2026-04')).toBe('2026-04-30')
  expect(somarDias('2026-03-01', -1)).toBe('2026-02-28')
  expect(umAnoDepois('2028-02-29')).toBe('2029-02-28')
})
test('à noite no Brasil ainda é hoje', () => {
  expect(hojeNoBrasil(new Date('2026-05-01T01:00:00Z'))).toBe('2026-04-30')
})
test('reajuste conta um ano do início ou do último reajuste', () => {
  expect(proximoReajuste({ inicio: '2025-03-10', ultimoReajuste: null })).toBe('2026-03-10')
  expect(proximoReajuste({ inicio: '2025-03-10', ultimoReajuste: '2026-04-01' })).toBe('2027-04-01')
  expect(reajustar(30_000, 462)).toBe(31_386)
  expect(reajustarPaginas({ franquia: 100, preco: 800 }, 1000)).toEqual({ franquia: 100, preco: 880 })
})
test('meses cobrados que um encerramento mudaria', () => {
  const cobradas = ['2026-03', '2026-04']
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-05-01', false)).toEqual([])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-05-01', true)).toEqual(['2026-04'])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-04-20', false)).toEqual([])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-04-01', false)).toEqual(['2026-04'])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-06-15', false)).toEqual([])
})
test('preço por página guarda frações de centavo', () => {
  expect([lerPrecoPorPagina('R$ 0,085'), lerPrecoPorPagina('0.08'), lerPrecoPorPagina('x')]).toEqual([
    850,
    800,
    null,
  ])
  expect(formatarPrecoPorPagina(850).replace(/\s/g, ' ')).toBe('R$ 0,085')
  expect(valorDasPaginas(333, 850)).toBe(2831) // 28,305 → 28,31
})
test('leituras vizinhas delimitam o contador', () => {
  const leitura = (competencia: string, contador: number): Leitura => ({
    id: competencia,
    instalacaoId: 'i',
    competencia,
    data: `${competencia}-28`,
    contador,
  })
  const inicial = 5
  const lidas = [leitura('2026-05', 300), leitura('2026-03', 100)]
  const limites = { contadorInicial: inicial, contadorFinal: 400 }
  expect(vizinhas(lidas, '2026-04', limites)).toEqual({
    anterior: 100,
    proxima: 300,
  })
  expect(vizinhas(lidas, '2026-02', limites)).toEqual({ anterior: inicial, proxima: 100 })
  expect(vizinhas(lidas, '2026-06', limites).proxima).toEqual(400)
  // Quem passou de valor fixo para páginas conta a partir do contador da mudança.
  expect(contadorDePartida({ contador: 100 }, { contadorInicial: 900 })).toBe(900)
})

test('descreve o contador por extenso', () => {
  expect(descreverContador(1200)).toBe('1.200 páginas')
})
