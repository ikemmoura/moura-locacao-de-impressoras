import { expect, test } from 'vitest'
import { chaveCliente, chavesDeClienteCadastrado, descreverEndereco } from './cliente'
import { separarRepetidos } from './importacao'
import { perderiaOProprioAcesso, podeUsar, type Usuario } from './usuario'

test('permissões por perfil', () => {
  expect(podeUsar('admin', 'usuarios')).toBe(true)
  expect(podeUsar('funcionario', 'usuarios')).toBe(false)
  expect(podeUsar('admin', 'faturamento')).toBe(true)
  expect(podeUsar('funcionario', 'faturamento')).toBe(false)
  expect(podeUsar('funcionario', 'cobrancas')).toBe(true)
})
test('mudanças que tirariam o próprio acesso', () => {
  const eu: Usuario = { id: '1', email: 'a@x.com', nome: 'A', papel: 'admin', ativo: true }
  expect(perderiaOProprioAcesso(eu, { ...eu, nome: 'Novo nome' })).toBe(false)
  expect(perderiaOProprioAcesso(eu, { ...eu, ativo: false })).toBe(true)
  expect(perderiaOProprioAcesso(eu, { ...eu, papel: 'funcionario' })).toBe(true)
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

test('endereço em uma linha, só com o que foi preenchido', () => {
  const vazio = { id: 'e', descricao: 'Matriz', cep: null, numero: null, complemento: null, bairro: null }
  const endereco = { ...vazio, logradouro: 'Rua A', cidade: null, uf: null }
  expect(descreverEndereco(endereco)).toBe('Rua A')
  expect(descreverEndereco({ ...endereco, numero: '10', cidade: 'Lagoa', uf: 'RS' })).toBe(
    'Rua A, 10, Lagoa/RS',
  )
})
