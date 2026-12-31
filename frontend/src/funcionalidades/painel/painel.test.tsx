import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { hojeNoBrasil, somarDias } from '../../../../shared/dominio/data'
import { renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaPainel } from './PaginaPainel'

const zerado = { disponivel: 0, locada: 0, manutencao: 0, baixada: 0 }

test('mostra os totais e liga cada status à lista filtrada', async () => {
  simularApi({ 'GET /painel': { clientesAtivos: 9, impressoras: { ...zerado, disponivel: 3, locada: 4 } } })
  renderizar(<PaginaPainel />)
  expect(await screen.findByText('7 no total')).toBeTruthy()
  expect(screen.getByRole('link', { name: /Locada/ }).getAttribute('href')).toBe('/impressoras?status=locada')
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
  const impressoras = { disponivel: 0, locada: 0, manutencao: 0, baixada: 0 }
  const financeiro = { aReceberCentavos: 100_000, atrasadoCentavos: 30_000, recebidoCentavos: 0 }
  simularApi({ 'GET /painel': { clientesAtivos: 1, impressoras, financeiro } })
  const { unmount } = renderizar(<PaginaPainel />)
  const atrasado = await screen.findByRole('link', { name: /Atrasado/ })
  expect(atrasado.textContent).toMatch(/300,00/)
  expect(atrasado.getAttribute('href')).toBe('/cobrancas?situacao=atrasada')
  unmount()
  simularApi({ 'GET /painel': { clientesAtivos: 1, impressoras } })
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

test('mostra os chamados abertos e os produtos acabando', async () => {
  const resumo = { clientesAtivos: 1, impressoras: zerado, manutencoesAbertas: 3, produtosAcabando: 2 }
  simularApi({ 'GET /painel': resumo })
  renderizar(<PaginaPainel />, { papel: 'tecnico' })
  expect((await screen.findByRole('link', { name: /Chamados abertos/ })).textContent).toMatch('3')
  const acabando = screen.getByRole('link', { name: /Produtos acabando/ })
  expect([acabando.textContent, acabando.getAttribute('href')]).toEqual([
    'Produtos acabando2',
    '/estoque?situacao=acabando',
  ])
})
