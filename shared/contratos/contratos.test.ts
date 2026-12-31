import { expect, test } from 'vitest'
import type { z } from 'zod'
import { MAX_LINHAS_IMPORTACAO } from '../dominio/importacao'
import { esquemaCliente } from './cliente'
import { esquemaLote } from './importacao'
import { esquemaImpressora } from './impressora'
import { esquemaModelo } from './modelo'
import { esquemaUsuario } from './usuario'

const erro = (esquema: z.ZodType, dado: unknown) => esquema.safeParse(dado).error?.issues[0]?.message
const impressora = { numeroSerie: 'a1' }

test('cliente: limpa os dados e completa o que falta', () => {
  const cliente = esquemaCliente.parse({
    tipo: 'PJ',
    nome: ' Sol ',
    documento: '11.222.333/0001-81',
    email: '',
  })
  expect(cliente).toMatchObject({
    nome: 'Sol',
    documento: '11222333000181',
    email: null,
    ativo: true,
    contatos: [],
  })
})
test('cliente: recusa dados inválidos', () => {
  expect(erro(esquemaCliente, { tipo: 'PJ', nome: ' ' })).toBe('Informe o nome ou a razão social')
  expect(erro(esquemaCliente, { tipo: 'PJ', nome: 'A', documento: '1' })).toBe('CNPJ inválido')
  expect(erro(esquemaCliente, { tipo: 'PF', nome: 'A', documento: '11222333000181' })).toBe('CPF inválido')
  expect(erro(esquemaCliente, { tipo: 'PF', nome: 'A', email: 'x' })).toBe('E-mail inválido')
})
test('impressora: padroniza a série e valida data e valor', () => {
  expect(esquemaImpressora.parse(impressora)).toMatchObject({ numeroSerie: 'A1', status: 'disponivel' })
  expect(erro(esquemaImpressora, { ...impressora, dataCompra: '2024-02-31' })).toBe('Data inválida')
  expect(erro(esquemaImpressora, { ...impressora, valorCompraCentavos: NaN })).toBe(
    'Valor da compra: valor inválido',
  )
})
test('modelo: quantidade é um número inteiro, não negativo', () => {
  const modelo = { marca: ' HP ', modelo: 'M1', quantidade: 0 }
  expect(esquemaModelo.parse(modelo)).toMatchObject({ marca: 'HP', colorida: false, quantidade: 0 })
  expect(erro(esquemaModelo, { ...modelo, quantidade: -1 })).toBe('Quantidade: não pode ser negativo')
  expect(erro(esquemaModelo, { ...modelo, quantidade: 1.5 })).toBeTruthy()
})
test('usuário: e-mail em minúsculas e perfil conhecido', () => {
  expect(esquemaUsuario.parse({ email: 'A@X.com', nome: 'A', papel: 'admin' }).email).toBe('a@x.com')
  expect(esquemaUsuario.safeParse({ email: 'a@x.com', nome: 'A', papel: 'dono' }).success).toBe(false)
})
test('lote de importação tem mínimo e máximo', () => {
  const lote = esquemaLote(esquemaImpressora)
  expect(erro(lote, { linhas: [] })).toBe('Nenhuma linha para importar')
  expect(erro(lote, { linhas: Array(MAX_LINHAS_IMPORTACAO + 1).fill(impressora) })).toMatch('até 2000 linhas')
})
