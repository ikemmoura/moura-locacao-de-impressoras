import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { renderizar, simularApi } from '../compartilhado/testes'
import { App } from './App'

const painel = { clientesAtivos: 1, impressoras: { disponivel: 1, locada: 0, baixada: 0 } }
const usuario = (papel: string) => ({ id: '1', email: 'a@x.com', nome: 'Ana', papel, ativo: true })

test('o menu mostra só o que o perfil pode usar', async () => {
  simularApi({ 'GET /eu': usuario('tecnico'), 'GET /painel': painel })
  renderizar(<App />)
  await screen.findByRole('heading', { name: 'Painel' })
  const menu = screen.getByRole('navigation', { name: 'Principal' })
  expect([...menu.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
    'Painel',
    'Clientes',
    'Impressoras',
    'Contadores',
    'Estoque',
  ])
})
test('quem cobra não precisa da página de contadores', async () => {
  simularApi({ 'GET /eu': usuario('financeiro'), 'GET /painel': painel, 'GET /contas/avisos': [] })
  renderizar(<App />)
  expect(await screen.findByRole('link', { name: 'Cobranças' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Contadores' })).toBeNull()
})
test('rota sem permissão volta ao painel', async () => {
  simularApi({ 'GET /eu': usuario('tecnico'), 'GET /painel': painel })
  renderizar(<App />, { rota: '/usuarios' })
  expect(await screen.findByRole('heading', { name: 'Painel' })).toBeTruthy()
})
test('quem não tem acesso vê o motivo', async () => {
  simularApi({ 'GET /eu': { status: 403, corpo: { erro: 'a@x.com não tem acesso.' } } })
  renderizar(<App />)
  expect((await screen.findByRole('alert')).textContent).toBe('a@x.com não tem acesso.')
})
test('a tela de entrada apresenta a marca', () => {
  simularApi({ 'GET /eu': usuario('admin') })
  renderizar(<App />)
  expect(screen.getByAltText(/Um nome forte em informática/)).toBeTruthy()
  expect(screen.getByText('Mais de 40 anos no mercado')).toBeTruthy()
})

test('no celular, o que não cabe na barra fica em "Mais"', async () => {
  simularApi({ 'GET /eu': usuario('admin'), 'GET /painel': painel })
  renderizar(<App />)
  const usuarios = await screen.findByRole('link', { name: 'Usuários' })
  expect(usuarios.className).toContain('max-md:hidden')
  await userEvent.click(screen.getByRole('button', { name: 'Mais' }))
  expect(usuarios.className).not.toContain('max-md:hidden')
})

const conta = (id: string) => ({ id, descricao: id, vencimento: '2026-05-10', valorCentavos: 1 })

test('o menu conta as despesas que pedem atenção', async () => {
  simularApi({
    'GET /eu': usuario('financeiro'),
    'GET /painel': painel,
    'GET /contas/avisos': [conta('a'), conta('b')],
  })
  renderizar(<App />, { rota: '/usuarios' })
  expect(await screen.findByRole('link', { name: /Despesas.*2 contas pedem atenção/ })).toBeTruthy()
})
