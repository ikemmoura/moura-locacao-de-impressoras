import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { renderizar, simularApi } from '../compartilhado/testes'
import { App } from './App'

const painel = { clientesAtivos: 1, impressoras: { disponivel: 1, locada: 0, manutencao: 0, baixada: 0 } }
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
  ])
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
