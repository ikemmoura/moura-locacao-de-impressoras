import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { renderizar, simularApi } from '../compartilhado/testes'
import { App } from './App'

const painel = { clientesAtivos: 1, impressoras: { disponiveis: 1, locadas: 0 } }
const usuario = (papel: string) => ({ id: '1', email: 'a@x.com', nome: 'Ana', papel, ativo: true })

test('o menu mostra só o que o perfil pode usar', async () => {
  simularApi({ 'GET /eu': usuario('tecnico'), 'GET /painel': painel })
  renderizar(<App />)
  await screen.findByRole('heading', { name: 'Painel' })
  const menu = screen.getByRole('navigation', { name: 'Principal' })
  expect([...menu.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
    'Painel',
    'Clientes',
    'Contadores',
    'Ordens de serviço',
    'Estoque',
  ])
})
test('o administrador vê o menu enxuto', async () => {
  simularApi({ 'GET /eu': usuario('admin'), 'GET /painel': painel, 'GET /contas/avisos': [] })
  renderizar(<App />)
  const menu = await screen.findByRole('navigation', { name: 'Principal' })
  expect([...menu.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
    'Painel',
    'Clientes',
    'Contratos',
    'Cobranças',
    'Ordens de serviço',
    'Vendas',
    'Despesas',
    'Estoque',
    'Configurações',
  ])
})
test('Estoque abre em Impressoras e troca de aba', async () => {
  const vazia = { itens: [], total: 0, pagina: 1, porPagina: 50 }
  simularApi({ 'GET /eu': usuario('tecnico'), 'GET /modelos': vazia, 'GET /estoque': vazia })
  renderizar(<App />, { rota: '/estoque' })
  expect(await screen.findByRole('heading', { name: 'Impressoras' })).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: 'Produtos' }))
  expect(await screen.findByRole('heading', { name: 'Produtos' })).toBeTruthy()
})
test('com uma aba só, ela não aparece', async () => {
  simularApi({ 'GET /eu': usuario('financeiro'), 'GET /contas/avisos': [] })
  renderizar(<App />, { rota: '/configuracoes' })
  expect(await screen.findByRole('heading', { name: 'Importar planilha' })).toBeTruthy()
  expect(screen.queryByRole('navigation', { name: 'Configurações' })).toBeNull()
})
test('quem cobra não precisa da página de contadores', async () => {
  simularApi({ 'GET /eu': usuario('financeiro'), 'GET /painel': painel, 'GET /contas/avisos': [] })
  renderizar(<App />)
  expect(await screen.findByRole('link', { name: 'Cobranças' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Contadores' })).toBeNull()
})
test('rota sem permissão volta ao painel', async () => {
  simularApi({ 'GET /eu': usuario('tecnico'), 'GET /painel': painel })
  renderizar(<App />, { rota: '/configuracoes/usuarios' })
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
  const configuracoes = await screen.findByRole('link', { name: 'Configurações' })
  expect(configuracoes.className).toContain('max-md:hidden')
  await userEvent.click(screen.getByRole('button', { name: 'Mais' }))
  expect(configuracoes.className).not.toContain('max-md:hidden')
})

const conta = (id: string) => ({ id, descricao: id, vencimento: '2026-05-10', valorCentavos: 1 })

test('o menu conta as despesas que pedem atenção', async () => {
  simularApi({
    'GET /eu': usuario('financeiro'),
    'GET /painel': painel,
    'GET /contas/avisos': [conta('a'), conta('b')],
  })
  renderizar(<App />, { rota: '/configuracoes' })
  expect(await screen.findByRole('link', { name: /Despesas.*2 contas pedem atenção/ })).toBeTruthy()
})
