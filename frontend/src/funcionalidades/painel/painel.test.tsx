import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { hojeNoBrasil, somarDias } from '../../../../shared/dominio/data'
import { renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaPainel } from './PaginaPainel'

const zerado = { disponiveis: 0, locadas: 0 }
const resumo = {
  clientesAtivos: 1,
  impressoras: zerado,
  produtosAcabando: 0,
  ordensEmAndamento: 0,
  financeiro: { aReceberCentavos: 0, atrasadoCentavos: 0, recebidoCentavos: 0 },
  despesas: { aPagarCentavos: 0, atrasadoCentavos: 0, pagoCentavos: 0 },
}

test('mostra os totais e liga às impressoras', async () => {
  const impressoras = { disponiveis: 3, locadas: 4 }
  simularApi({ 'GET /painel': { ...resumo, clientesAtivos: 9, ordensEmAndamento: 5, impressoras } })
  renderizar(<PaginaPainel />)
  expect(await screen.findByText('7 no total')).toBeTruthy()
  expect(screen.getByRole('link', { name: /Locada/ }).getAttribute('href')).toBe('/estoque/impressoras')
  const ordens = screen.getByRole('link', { name: /Ordens em andamento/ })
  expect([ordens.getAttribute('href'), ordens.textContent]).toEqual(['/ordens', 'Ordens em andamento5'])
  expect(screen.queryByText('Comece pelos seus cadastros')).toBeNull()
})
test('vazio, orienta os primeiros passos', async () => {
  simularApi({ 'GET /painel': { ...resumo, clientesAtivos: 0 } })
  renderizar(<PaginaPainel />)
  expect(await screen.findByText('Comece pelos seus cadastros')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Importar planilha' })).toBeTruthy()
})
test('mostra a falha da API', async () => {
  simularApi({ 'GET /painel': { status: 500, corpo: { erro: 'Erro interno. Tente novamente.' } } })
  renderizar(<PaginaPainel />)
  expect((await screen.findByRole('alert')).textContent).toMatch('Erro interno')
})
test('sem o faturamento, mostra só o resto', async () => {
  simularApi({ 'GET /painel': { ...resumo, financeiro: undefined, despesas: undefined } })
  renderizar(<PaginaPainel />)
  expect(await screen.findByText('Clientes ativos')).toBeTruthy()
  expect(screen.queryByText('Atrasado')).toBeNull()
})
test('mostra os valores e liga às cobranças', async () => {
  const financeiro = { aReceberCentavos: 100_000, atrasadoCentavos: 30_000, recebidoCentavos: 0 }
  simularApi({ 'GET /painel': { ...resumo, financeiro } })
  renderizar(<PaginaPainel />)
  const [dasCobrancas, dasDespesas] = await screen.findAllByRole('link', { name: /Atrasado/ })
  expect(dasCobrancas!.textContent).toMatch(/300,00/)
  expect(dasCobrancas!.getAttribute('href')).toBe('/cobrancas/todas?situacao=atrasada')
  expect(dasDespesas!.getAttribute('href')).toBe('/despesas?situacao=atrasada')
})

test('avisa das contas perto do vencimento', async () => {
  const hoje = hojeNoBrasil()
  const conta = (id: string, dias: number) => ({
    id,
    descricao: `Conta ${id}`,
    vencimento: somarDias(hoje, dias),
    valorCentavos: 1000,
  })
  const rotas = {
    'GET /painel': resumo,
    'GET /contas/avisos': [conta('a', -2), conta('b', 1)],
  }
  simularApi(rotas)
  renderizar(<PaginaPainel />)
  expect(await screen.findByText('Venceu há 2 dias')).toBeTruthy()
  expect(screen.getByText('Vence amanhã')).toBeTruthy()
})

test('mostra os produtos acabando', async () => {
  simularApi({ 'GET /painel': { ...resumo, produtosAcabando: 2 } })
  renderizar(<PaginaPainel />)
  const acabando = await screen.findByRole('link', { name: /Produtos acabando/ })
  expect([acabando.textContent, acabando.getAttribute('href')]).toEqual([
    'Produtos acabando2',
    '/estoque/produtos?situacao=acabando',
  ])
})
