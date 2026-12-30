import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaImportacao } from './PaginaImportacao'

const enviarCsv = async (texto: string) =>
  userEvent.upload(screen.getByLabelText(/arquivo/), new File([texto], 'clientes.csv', { type: 'text/csv' }))

test('confere, importa só as linhas boas e mostra o resultado', async () => {
  const chamadas = simularApi({ 'POST /clientes/importacao': { inseridos: 1, repetidos: ['Sol'] } })
  renderizar(<PaginaImportacao />)
  await enviarCsv('Nome;CNPJ\nSol;11.222.333/0001-81\nLua;\nRuim;123\n')
  expect(await screen.findByText('CNPJ inválido')).toBeTruthy()
  expect(chamadas).toEqual([]) // nada é enviado antes da confirmação
  await userEvent.click(screen.getByRole('button', { name: 'Importar 2 clientes' }))
  expect(await screen.findByText('Importação concluída')).toBeTruthy()
  expect(screen.getByText('Já existiam e não foram alterados: 1')).toBeTruthy()
  expect((chamadas[0]!.corpo as { linhas: { nome: string }[] }).linhas.map((l) => l.nome)).toEqual([
    'Sol',
    'Lua',
  ])
})
test('pede a coluna obrigatória que não foi reconhecida', async () => {
  renderizar(<PaginaImportacao />)
  await enviarCsv('Coluna X;Coluna Y\nSol;1\n')
  expect((await screen.findByRole('alert')).textContent).toMatch('Nome / Razão social')
  await userEvent.selectOptions(screen.getByLabelText(/Nome \/ Razão social/), 'Coluna X')
  expect(screen.getByRole('button', { name: 'Importar 1 clientes' })).toBeTruthy()
})
