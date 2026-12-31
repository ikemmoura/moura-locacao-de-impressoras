import { expect, test } from 'vitest'
import type { z } from 'zod'
import { MAX_LINHAS_IMPORTACAO } from '../dominio/importacao'
import { esquemaCliente } from './cliente'
import { esquemaLote } from './importacao'
import { esquemaModelo } from './modelo'
import { esquemaUsuario } from './usuario'

const erro = (esquema: z.ZodType, dado: unknown) => esquema.safeParse(dado).error?.issues[0]?.message
const modelo = { marca: ' HP ', modelo: 'M1', quantidade: 0 }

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
test('modelo: quantidade é um número inteiro, não negativo', () => {
  expect(esquemaModelo.parse(modelo)).toMatchObject({ marca: 'HP', quantidade: 0 })
  expect(erro(esquemaModelo, { ...modelo, quantidade: -1 })).toBe('Quantidade: não pode ser negativo')
  expect(erro(esquemaModelo, { ...modelo, quantidade: 1.5 })).toBeTruthy()
})
test('usuário: e-mail em minúsculas e perfil conhecido', () => {
  expect(esquemaUsuario.parse({ email: 'A@X.com', nome: 'A', papel: 'admin' }).email).toBe('a@x.com')
  expect(esquemaUsuario.safeParse({ email: 'a@x.com', nome: 'A', papel: 'dono' }).success).toBe(false)
})
test('lote de importação tem mínimo e máximo', () => {
  const lote = esquemaLote(esquemaModelo)
  expect(erro(lote, { linhas: [] })).toBe('Nenhuma linha para importar')
  expect(erro(lote, { linhas: Array(MAX_LINHAS_IMPORTACAO + 1).fill(modelo) })).toMatch('até 2000 linhas')
})
