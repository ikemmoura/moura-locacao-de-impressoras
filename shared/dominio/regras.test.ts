import { expect, test } from 'vitest'
import { chaveCliente, chavesDeClienteCadastrado } from './cliente'
import { separarRepetidos } from './importacao'
import { perderiaOProprioAcesso, podeEditar, type Usuario } from './usuario'

test('permissões por perfil', () => {
  expect(podeEditar('tecnico', 'leituras')).toBe(true)
  expect(podeEditar('tecnico', 'cobrancas')).toBe(false)
  expect(podeEditar('admin', 'usuarios')).toBe(true)
  expect(podeEditar('financeiro', 'usuarios')).toBe(false)
  expect(podeEditar('financeiro', 'importacao')).toBe(true)
  expect(podeEditar('tecnico', 'impressoras')).toBe(true)
  expect(podeEditar('tecnico', 'clientes')).toBe(false)
  expect(podeEditar('tecnico', 'estoque')).toBe(true)
  expect(podeEditar('tecnico', 'manutencoes')).toBe(true)
})
test('mudanças que tirariam o próprio acesso', () => {
  const eu: Usuario = { id: '1', email: 'a@x.com', nome: 'A', papel: 'admin', ativo: true }
  expect(perderiaOProprioAcesso(eu, { ...eu, nome: 'Novo nome' })).toBe(false)
  expect(perderiaOProprioAcesso(eu, { ...eu, ativo: false })).toBe(true)
  expect(perderiaOProprioAcesso(eu, { ...eu, papel: 'tecnico' })).toBe(true)
  expect(perderiaOProprioAcesso(eu, { ...eu, email: 'b@x.com' })).toBe(true)
})
test('identifica cliente pelo documento ou, na falta dele, pelo nome', () => {
  expect(chaveCliente({ nome: 'José', documento: '123' })).toBe('123')
  expect(chaveCliente({ nome: 'JOSÉ', documento: null })).toBe(
    chaveCliente({ nome: 'jose', documento: null }),
  )
  expect(chavesDeClienteCadastrado({ nome: 'José', documento: '123' })).toEqual(['123', 'nome:jose'])
})
test('separa repetidos do banco e do próprio arquivo, mantendo a ordem', () => {
  expect(separarRepetidos(['a', 'b', 'a', 'c'], ['c'], (x) => x)).toEqual({
    novos: ['a', 'b'],
    repetidos: ['a', 'c'],
  })
})
