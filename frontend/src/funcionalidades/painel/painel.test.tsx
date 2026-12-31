import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { hojeNoBrasil, somarDias } from '../../../../shared/dominio/data'
import { renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaPainel } from './PaginaPainel'

const zerado = { disponiveis: 0, locadas: 0 }

test('mostra os totais e liga às impressoras', async () => {
  const impressoras = { disponiveis: 3, locadas: 4 }
  simularApi({ 'GET /painel': { clientesAtivos: 9, ordensEmAndamento: 5, impressoras } })
  renderizar(<PaginaPainel />)
  expect(await screen.findByText('7 no total')).toBeTruthy()
  expect(screen.getByRole('link', { name: /Locada/ }).getAttribute('href')).toBe('/estoque/impressoras')
  const ordens = screen.getByRole('link', { name: /Ordens em andamento/ })
  expect([ordens.getAttribute('href'), ordens.textContent]).toEqual(['/ordens', 'Ordens em andamento5'])
  expect(screen.queryByText('Comece pelos seus cadastros')).toBeNull()
})
test('vazio, orienta os primeiros passos conforme o perfil', async () => {
  simularApi({ 'GET /painel': { clientesAtivos: 0, impressoras: zerado } })
  renderizar(<PaginaPainel />, { papel: 'tecnico' })
  expect(await screen.findByText('Comece pelos seus cadastros')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Importar planilha' })).toBeNull()
})
test('mostra a falha da API', async () => {
  simularApi({ 'GET /painel': { status: 500, corpo: { erro: 'Erro interno. Tente novamente.' } } })
  renderizar(<PaginaPainel />)
  expect((await screen.findByRole('alert')).textContent).toMatch('Erro interno')
})
test('mostra os valores só quando a API os envia', async () => {
  const financeiro = { aReceberCentavos: 100_000, atrasadoCentavos: 30_000, recebidoCentavos: 0 }
  simularApi({ 'GET /painel': { clientesAtivos: 1, impressoras: zerado, financeiro } })
  const { unmount } = renderizar(<PaginaPainel />)
  const atrasado = await screen.findByRole('link', { name: /Atrasado/ })
  expect(atrasado.textContent).toMatch(/300,00/)
  expect(atrasado.getAttribute('href')).toBe('/cobrancas/todas?situacao=atrasada')
  unmount()
  simularApi({ 'GET /painel': { clientesAtivos: 1, impressoras: zerado } })
  renderizar(<PaginaPainel />)
  await screen.findByRole('heading', { name: 'Painel' })
  expect(screen.queryByText('Atrasado')).toBeNull()
})

test('avisa das contas perto do vencimento, mas não ao técnico', async () => {
  const hoje = hojeNoBrasil()
  const conta = (id: string, dias: number) => ({
    id,
    descricao: `Conta ${id}`,
    vencimento: somarDias(hoje, dias),
    valorCentavos: 1000,
  })
  const rotas = {
    'GET /painel': { clientesAtivos: 1, impressoras: zerado },
    'GET /contas/avisos': [conta('a', -2), conta('b', 1)],
  }
  const chamadas = simularApi(rotas)
  const { unmount } = renderizar(<PaginaPainel />)
  expect(await screen.findByText('Venceu há 2 dias')).toBeTruthy()
  expect(screen.getByText('Vence amanhã')).toBeTruthy()
  unmount()
  chamadas.length = 0
  renderizar(<PaginaPainel />, { papel: 'tecnico' })
  await screen.findByRole('heading', { name: 'Painel' })
  expect(chamadas.map((c) => c.rota)).toEqual(['/painel'])
})

test('mostra os produtos acabando', async () => {
  const resumo = { clientesAtivos: 1, impressoras: zerado, produtosAcabando: 2 }
  simularApi({ 'GET /painel': resumo })
  renderizar(<PaginaPainel />, { papel: 'tecnico' })
  const acabando = await screen.findByRole('link', { name: /Produtos acabando/ })
  expect([acabando.textContent, acabando.getAttribute('href')]).toEqual([
    'Produtos acabando2',
    '/estoque/produtos?situacao=acabando',
  ])
})
