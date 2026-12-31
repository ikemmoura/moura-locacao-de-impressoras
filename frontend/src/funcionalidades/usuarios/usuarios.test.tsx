import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaUsuarios } from './PaginaUsuarios'

const eu = { id: 'eu', email: 'eu@x.com', nome: 'Eu', papel: 'admin', ativo: true }

test('cadastra um usuário', async () => {
  const chamadas = simularApi({ 'GET /usuarios': [eu], 'POST /usuarios': { status: 201, corpo: eu } })
  renderizar(<PaginaUsuarios />)
  await userEvent.click(screen.getByRole('button', { name: 'Novo usuário' }))
  await userEvent.type(screen.getByLabelText('Nome'), 'Téo')
  await userEvent.type(screen.getByLabelText('E-mail'), 'teo@x.com')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({
    nome: 'Téo',
    email: 'teo@x.com',
    papel: 'funcionario',
    ativo: true,
  })
})
test('não deixa mudar o próprio acesso', async () => {
  simularApi({ 'GET /usuarios': [eu] })
  renderizar(<PaginaUsuarios />)
  await userEvent.click(await screen.findByRole('button', { name: /eu@x.com/ }))
  for (const campo of ['E-mail', 'Perfil', 'Acesso liberado'])
    expect(screen.getByLabelText<HTMLInputElement>(campo).disabled, campo).toBe(true)
  expect(screen.getByLabelText<HTMLInputElement>('Nome').disabled).toBe(false)
})
