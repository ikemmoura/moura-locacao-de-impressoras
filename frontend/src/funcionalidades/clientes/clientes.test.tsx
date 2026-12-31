import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaClientes } from './PaginaClientes'

const sol = {
  id: 'c1',
  tipo: 'PJ',
  nome: 'Padaria Sol',
  nomeFantasia: null,
  documento: '11222333000181',
  inscricaoEstadual: null,
  email: null,
  telefone: '51 9999',
  observacoes: null,
  ativo: true,
}

test('lista os clientes com o CNPJ formatado', async () => {
  simularApi({ 'GET /clientes': pagina([sol]) })
  renderizar(<PaginaClientes />)
  expect(await screen.findByText('Padaria Sol')).toBeTruthy()
  expect(screen.getByText('11.222.333/0001-81')).toBeTruthy()
})
test('busca com atraso e envia o texto à API', async () => {
  const chamadas = simularApi({ 'GET /clientes': pagina([]) })
  renderizar(<PaginaClientes />)
  await userEvent.type(screen.getByRole('searchbox'), 'sol')
  await waitFor(() => expect(chamadas.at(-1)!.rota).toBe('/clientes?q=sol'))
  expect(await screen.findByText('Nenhum cliente encontrado com estes filtros.')).toBeTruthy()
})
test('cadastra com endereço e fecha a janela', async () => {
  const chamadas = simularApi({ 'GET /clientes': pagina([]), 'POST /clientes': { status: 201, corpo: sol } })
  renderizar(<PaginaClientes />)
  await userEvent.click(screen.getByRole('button', { name: 'Novo cliente' }))
  await userEvent.type(screen.getByLabelText('Nome ou razão social'), 'Lua')
  await userEvent.click(screen.getAllByRole('button', { name: 'Adicionar' })[0]!)
  await userEvent.type(screen.getByLabelText('Rua'), 'Rua A')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    tipo: 'PJ',
    nome: 'Lua',
    enderecos: [{ descricao: 'Matriz', logradouro: 'Rua A' }],
  })
})
test('mostra o erro da API, destaca o campo e mantém o que foi digitado', async () => {
  simularApi({
    'GET /clientes': pagina([]),
    'POST /clientes': { status: 400, corpo: { erro: 'CNPJ inválido', campo: 'documento' } },
  })
  renderizar(<PaginaClientes />)
  await userEvent.click(screen.getByRole('button', { name: 'Novo cliente' }))
  await userEvent.type(screen.getByLabelText('CPF ou CNPJ'), '123')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect((await screen.findByRole('alert')).textContent).toBe('CNPJ inválido')
  const campo = screen.getByLabelText<HTMLInputElement>('CPF ou CNPJ')
  expect([campo.value, campo.getAttribute('aria-invalid')]).toEqual(['123', 'true'])
})
test('cadastra só com o essencial; o CPF diz que é pessoa física', async () => {
  const chamadas = simularApi({ 'GET /clientes': pagina([]), 'POST /clientes': sol })
  renderizar(<PaginaClientes />)
  await userEvent.click(screen.getByRole('button', { name: 'Novo cliente' }))
  expect(screen.getByText('Mais dados').closest('details')!.open).toBe(false)
  await userEvent.type(screen.getByLabelText('Nome ou razão social'), 'Ana')
  await userEvent.type(screen.getByLabelText('CPF ou CNPJ'), '529.982.247-25')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({ tipo: 'PF', nome: 'Ana' })
})
test('ao editar, o que já está preenchido em "Mais dados" aparece', async () => {
  const comEmail = { ...sol, email: 'a@x.com', contatos: [], enderecos: [] }
  simularApi({ 'GET /clientes': pagina([sol]), 'GET /clientes/c1': comEmail })
  renderizar(<PaginaClientes />)
  await userEvent.click(await screen.findByRole('button', { name: 'Padaria Sol' }))
  expect((await screen.findByText('Mais dados')).closest('details')!.open).toBe(true)
})
test('técnico consulta, mas não edita', async () => {
  simularApi({ 'GET /clientes': pagina([sol]), 'GET /clientes/c1': { ...sol, contatos: [], enderecos: [] } })
  renderizar(<PaginaClientes />, { papel: 'tecnico' })
  await userEvent.click(await screen.findByRole('button', { name: 'Padaria Sol' }))
  expect(await screen.findByRole('dialog')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Novo cliente' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
})
