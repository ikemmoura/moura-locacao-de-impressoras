import { expect, test } from 'vitest'
import { formatarReais, lerCentavos } from './dinheiro'
import { lerInteiro } from './numero'
import { normalizar } from './texto'

test('lê valores em reais como centavos', () => {
  expect(lerCentavos('R$ 1.234,56')).toBe(123456)
  expect(lerCentavos('1.500')).toBe(150000)
  expect(lerCentavos('1234.56')).toBe(123456)
  expect(lerCentavos('0,1')).toBe(10)
})
test.each(['', 'abc', '-5', '1,2,3', '1.23,4'])('recusa o valor "%s"', (texto) => {
  expect(lerCentavos(texto)).toBeNull()
})
test('formata centavos em reais', () => {
  expect(formatarReais(123456).replace(/\s/g, ' ')).toBe('R$ 1.234,56')
  expect(formatarReais(null)).toBe('')
})
test('lê inteiros com ou sem separador de milhar', () => {
  expect(lerInteiro(' 12.345 ')).toBe(12345)
  expect(lerInteiro('12345')).toBe(12345)
  for (const ruim of ['', '1,5', '1.5', 'dez', '-1']) expect(lerInteiro(ruim)).toBeNull()
})
test('normaliza texto para busca', () => {
  expect(normalizar('  Padaria  SÃO José ')).toBe('padaria sao jose')
})
