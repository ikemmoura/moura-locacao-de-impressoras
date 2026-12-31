import { expect, test } from 'vitest'
import { custoTotal, statusDepoisDoConserto, statusEmConserto } from './manutencao'

test('impressora com o cliente continua locada; as outras param para conserto', () => {
  expect(statusEmConserto('locada')).toBe('locada')
  expect(statusEmConserto('disponivel')).toBe('manutencao')
  expect(statusDepoisDoConserto('locada', 'baixada')).toBe('locada')
  expect(statusDepoisDoConserto('manutencao', 'disponivel')).toBe('disponivel')
  expect(statusDepoisDoConserto('manutencao', 'baixada')).toBe('baixada')
})
test('custo soma serviço e peças', () => {
  const conclusao = { concluidaEm: '2026-05-10', solucao: 'x', custoServicoCentavos: 8000 }
  expect(custoTotal({ conclusao, custoPecasCentavos: 1500 })).toBe(9500)
  expect(custoTotal({ conclusao: null, custoPecasCentavos: 1500 })).toBe(1500)
})
