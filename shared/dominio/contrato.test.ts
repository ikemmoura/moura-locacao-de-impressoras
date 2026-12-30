import { expect, test } from 'vitest'
import { cobrancasAfetadasPeloFim, proximoReajuste, reajustar, reajustarPaginas } from './contrato'
import { diasDoMes, hojeNoBrasil, somarDias, somarMeses, ultimoDia, umAnoDepois } from './data'
import { formatarPrecoPorPagina, lerPrecoPorPagina, valorDasPaginas } from './dinheiro'
import { descreverContador, menorQue, vizinhas, type Leitura } from './leitura'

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
  const paginas = {
    valorMinimoCentavos: 10_000,
    franquiaPb: 100,
    franquiaCor: 0,
    precoPb: 800,
    precoCor: 5000,
  }
  expect(reajustarPaginas(paginas, 1000)).toEqual({
    ...paginas,
    valorMinimoCentavos: 11_000,
    precoPb: 880,
    precoCor: 5500,
  })
})
test('meses cobrados que um encerramento mudaria', () => {
  const cobradas = ['2026-03', '2026-04']
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-05-01')).toEqual([])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-05-01', true)).toEqual(['2026-04'])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-04-20')).toEqual(['2026-04'])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-04-01')).toEqual(['2026-04'])
  expect(cobrancasAfetadasPeloFim(cobradas, '2026-06-15')).toEqual([])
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
  const leitura = (competencia: string, pb: number): Leitura => ({
    id: competencia,
    instalacaoId: 'i',
    competencia,
    data: `${competencia}-28`,
    contador: { pb, cor: 0 },
  })
  const inicial = { pb: 5, cor: 0 }
  const lidas = [leitura('2026-05', 300), leitura('2026-03', 100)]
  const limites = { contadorInicial: inicial, contadorFinal: { pb: 400, cor: 0 } }
  expect(vizinhas(lidas, '2026-04', limites)).toEqual({
    anterior: { pb: 100, cor: 0 },
    proxima: { pb: 300, cor: 0 },
  })
  expect(vizinhas(lidas, '2026-02', limites)).toEqual({ anterior: inicial, proxima: { pb: 100, cor: 0 } })
  expect(vizinhas(lidas, '2026-06', limites).proxima).toEqual({ pb: 400, cor: 0 })
  expect(menorQue({ pb: 10, cor: 0 }, { pb: 5, cor: 1 })).toBe(true)
})

test('descreve o contador por extenso', () => {
  expect(descreverContador({ pb: 1200, cor: 0 })).toBe('1.200 P&B')
  expect(descreverContador({ pb: 1200, cor: 50 })).toBe('1.200 P&B e 50 coloridas')
})
