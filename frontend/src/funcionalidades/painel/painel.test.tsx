import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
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
