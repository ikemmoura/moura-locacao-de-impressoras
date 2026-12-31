import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { expect, test, vi } from 'vitest'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaVenda } from './PaginaVenda'
import { PaginaVendas } from './PaginaVendas'

const HOJE = hojeNoBrasil()
const toner = { id: 't1', nome: 'Toner 26A', avisarEm: 0, saldo: 3, precoCentavos: 5000 }
const semPreco = { ...toner, id: 't2', nome: 'Mouse', precoCentavos: null }
const pagamento = { data: '2026-05-10', valorCentavos: 9000, forma: 'pix' }
const venda = {
  id: 'v1',
  numero: 5,
  clienteId: null,
  cliente: null,
  itens: [{ produtoId: 't1', descricao: 'Toner 26A', quantidade: 2, valorCentavos: 5000 }],
  descontoCentavos: 1000,
  data: '2026-05-10',
  canceladaEm: null,
  versao: 1,
  cobranca: { id: 'b1', status: 'paga', vencimento: '2026-05-10', pagamento },
}

function abrir(rota: string, respostas: object) {
  const chamadas = simularApi({ ...respostas })
  renderizar(
    <Routes>
      <Route path="/vendas" element={<PaginaVendas />} />
      <Route path="/vendas/:id" element={<PaginaVenda />} />
    </Routes>,
    { rota },
  )
  return chamadas
}
const clicar = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const janela = () => within(screen.getByRole('dialog'))
const alerta = async () => (await janela().findByRole('alert')).textContent
const enviado = (chamadas: ReturnType<typeof simularApi>) => chamadas.find((c) => c.metodo !== 'GET')

async function abrirNova() {
  const chamadas = abrir('/vendas', {
    'GET /vendas': pagina([]),
    'GET /estoque': pagina([toner, semPreco]),
    'GET /clientes': pagina([{ id: 'c1', nome: 'Escola Sol' }]),
    'POST /vendas': venda,
    'GET /vendas/v1': venda,
  })
  expect(await screen.findByText('Nenhuma venda registrada ainda.')).toBeTruthy()
  await clicar('Nova venda')
  return chamadas
}
async function escolherProduto(nome: string) {
  await userEvent.click(janela().getByLabelText('Produto'))
  await clicar(`${nome} (3 em estoque)`)
}
const digitar = (rotulo: string, texto: string) => userEvent.type(janela().getByLabelText(rotulo), texto)

test('no balcão: o preço vem do produto e o pagamento é o total, com desconto', async () => {
  const chamadas = await abrirNova()
  await clicar('Registrar venda')
  expect(await alerta()).toBe('Produto 1: Escolha o produto')
  await escolherProduto('Toner 26A')
  expect(janela().getByLabelText('Preço de cada (R$)')).toHaveProperty('value', '50,00')
  await digitar('Quantidade', '{Backspace}2')
  await digitar('Desconto (R$)', '10')
  expect(janela().getByRole('status').textContent).toMatch('90,00')
  await clicar('Registrar venda')
  expect(await screen.findByRole('heading', { name: 'Balcão' })).toBeTruthy()
  expect(enviado(chamadas)!.corpo).toEqual({
    itens: [{ produtoId: 't1', quantidade: 2, valorCentavos: 5000 }],
    descontoCentavos: 1000,
    pagamento: { data: HOJE, valorCentavos: 9000, forma: 'pix' },
  })
})
test('para pagar depois, vai com o cliente e o vencimento', async () => {
  const chamadas = await abrirNova()
  await escolherProduto('Toner 26A')
  await userEvent.selectOptions(janela().getByLabelText('Pagamento'), 'depois')
  await userEvent.click(janela().getByLabelText('Cliente'))
  await clicar('Escola Sol')
  await clicar('Registrar venda')
  await waitFor(() => expect(enviado(chamadas)).toBeTruthy())
  expect(enviado(chamadas)!.corpo).toMatchObject({ clienteId: 'c1', vencimento: HOJE })
  expect(enviado(chamadas)!.corpo).not.toHaveProperty('pagamento')
})
test('não deixa esquecer o preço; zero é brinde, sem pagamento', async () => {
  const chamadas = await abrirNova()
  await escolherProduto('Mouse')
  await clicar('Registrar venda')
  expect(await alerta()).toBe('Produto 1: Informe o preço')
  await digitar('Preço de cada (R$)', '0')
  await digitar('Desconto (R$)', '1')
  await clicar('Registrar venda')
  expect(await alerta()).toBe('O desconto é maior que o total')
  await userEvent.clear(janela().getByLabelText('Desconto (R$)'))
  await clicar('Registrar venda')
  await waitFor(() => expect(enviado(chamadas)).toBeTruthy())
  expect(enviado(chamadas)!.corpo).not.toHaveProperty('pagamento')
})

test('a lista mostra se foi paga, está a receber ou foi cancelada', async () => {
  const resumo = { ...venda, clienteNome: 'Balcão', descricao: '2x Toner 26A', totalCentavos: 9000 }
  const aberta = { status: 'aberta', vencimento: '2999-01-01' }
  abrir('/vendas', {
    'GET /vendas': pagina([
      resumo,
      { ...resumo, id: 'v2', cobranca: aberta },
      { ...resumo, id: 'v3', cobranca: null, canceladaEm: HOJE },
      { ...resumo, id: 'v4', cobranca: null },
    ]),
  })
  expect(await screen.findAllByText('Venda 5, 2x Toner 26A')).toHaveLength(4)
  for (const situacao of ['Paga', 'A receber', 'Cancelada', 'Sem cobrança'])
    expect(screen.getByText(situacao)).toBeTruthy()
})

test('cancelar lembra de devolver o que foi pago', async () => {
  const chamadas = abrir('/vendas/v1', {
    'GET /vendas/v1': venda,
    'POST /vendas/v1/cancelamento': venda,
  })
  await clicar('Cancelar venda')
  expect(janela().getByText(/devolva R\$\s90,00 ao cliente/)).toBeTruthy()
  await userEvent.click(janela().getByRole('button', { name: 'Cancelar venda' }))
  await waitFor(() => expect(enviado(chamadas)?.rota).toBe('/vendas/v1/cancelamento'))
})
test('venda cancelada não tem mais ações, só impressão', async () => {
  abrir('/vendas/v1', { 'GET /vendas/v1': { ...venda, canceladaEm: HOJE, cobranca: null } })
  expect(await screen.findByRole('button', { name: 'Imprimir' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Cancelar venda' })).toBeNull()
  expect(screen.getByText('Venda cancelada')).toBeTruthy()
})

test('o comprovante tem os produtos, o pagamento e avisa que não é nota fiscal', async () => {
  const imprimir = vi.fn()
  vi.stubGlobal('print', imprimir)
  abrir('/vendas/v1', { 'GET /vendas/v1': venda })
  await clicar('Imprimir')
  expect(imprimir).toHaveBeenCalledOnce()
  const folha = within(screen.getByRole('article', { name: 'Folha para impressão' }))
  expect(folha.getByRole('heading', { name: 'Comprovante de venda 5' })).toBeTruthy()
  expect(folha.getByRole('row', { name: /Desconto/ }).textContent).toMatch('-R$')
  expect(folha.getByRole('row', { name: /Total/ }).textContent).toMatch('90,00')
  expect(folha.getByText('Pago em 10/05/2026, por Pix.')).toBeTruthy()
  expect(folha.getByText('Este comprovante não é nota fiscal.')).toBeTruthy()
  expect(folha.queryByText('Cliente')).toBeNull()
})
