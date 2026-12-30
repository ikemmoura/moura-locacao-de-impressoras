import { expect, test } from 'vitest'
import { cnpjValido, cpfValido, formatarDocumento, limparDocumento } from './documento'

test('valida CPF pelos dígitos verificadores', () => {
  expect(cpfValido('52998224725')).toBe(true)
  expect(cpfValido('52998224724')).toBe(false)
  expect(cpfValido('11111111111')).toBe(false)
  expect(cpfValido('123')).toBe(false)
})
test('valida CNPJ numérico e alfanumérico', () => {
  expect(cnpjValido('11222333000181')).toBe(true)
  expect(cnpjValido('11222333000182')).toBe(false)
  expect(cnpjValido('12ABC34501DE35')).toBe(true) // exemplo oficial da Receita Federal
  expect(cnpjValido('00000000000000')).toBe(false)
})
test('limpa e formata', () => {
  expect(limparDocumento('12.abc.345/01de-35')).toBe('12ABC34501DE35')
  expect(formatarDocumento('12ABC34501DE35')).toBe('12.ABC.345/01DE-35')
  expect(formatarDocumento('52998224725')).toBe('529.982.247-25')
  expect(formatarDocumento(null)).toBe('')
})
