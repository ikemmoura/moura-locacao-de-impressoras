import { fireEvent, screen, waitFor, within } from '@testing-library/react'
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
const parcela = {
  id: 'b1',
  parcela: 1,
  parcelas: 1,
  status: 'aberta',
  vencimento: '2026-05-10',
  totalCentavos: 4500,
  pagamento: null,
}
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
  cobrancas: [{ ...parcela, status: 'paga', totalCentavos: 9000, pagamento }],
}
const parcelada = {
  ...venda,
  cobrancas: [
    { ...parcela, parcelas: 2, status: 'paga', pagamento: { ...pagamento, valorCentavos: 4500 } },
    { ...parcela, id: 'b2', parcela: 2, parcelas: 2, vencimento: '2999-06-10' },
  ],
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
  expect(enviado(chamadas)!.corpo).toMatchObject({ clienteId: 'c1', vencimento: HOJE, parcelas: 1 })
  expect(enviado(chamadas)!.corpo).not.toHaveProperty('pagamento')
})
test('parcelado: mostra cada parcela antes de registrar', async () => {
  const chamadas = await abrirNova()
  await escolherProduto('Toner 26A')
  await userEvent.selectOptions(janela().getByLabelText('Pagamento'), 'depois')
  await userEvent.selectOptions(janela().getByLabelText('Parcelas'), '3')
  const primeiro = janela().getByLabelText('Primeiro vencimento')
  fireEvent.change(primeiro, { target: { value: '2027-01-31' } })
  const parcelas = within(janela().getByRole('list', { name: 'Parcelas previstas' })).getAllByRole('listitem')
  expect(parcelas.map((p) => p.textContent!.replace(/\s/g, ' '))).toEqual([
    '1ª em 31/01/2027R$ 16,68',
    '2ª em 28/02/2027R$ 16,66',
    '3ª em 31/03/2027R$ 16,66',
  ])
  fireEvent.change(primeiro, { target: { value: '' } })
  expect(janela().queryByRole('list', { name: 'Parcelas previstas' })).toBeNull()
  fireEvent.change(primeiro, { target: { value: '2027-01-31' } })
  await clicar('Registrar venda')
  await waitFor(() => expect(enviado(chamadas)).toBeTruthy())
  expect(enviado(chamadas)!.corpo).toMatchObject({ vencimento: '2027-01-31', parcelas: 3 })
})
test('a venda parcelada lista as parcelas na tela e no papel', async () => {
  abrir('/vendas/v1', { 'GET /vendas/v1': parcelada })
  expect(await screen.findByRole('heading', { name: 'Parcelas' })).toBeTruthy()
  expect(screen.getAllByText('Paga em 10/05/2026')).toHaveLength(2)
  expect(screen.getAllByText('A receber, vence em 10/06/2999')).toHaveLength(2)
  expect(screen.getByRole('link', { name: 'Ver em Cobranças' })).toBeTruthy()
  await clicar('Cancelar venda')
  expect(janela().getByText(/já pagou R\$\s45,00/)).toBeTruthy()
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
  const andamento = { status: 'paga', vencimento: '2026-05-10', pagas: 1, parcelas: 1 }
  const aberta = { status: 'aberta', vencimento: '2999-01-01', pagas: 1, parcelas: 3 }
  abrir('/vendas', {
    'GET /vendas': pagina([
      { ...resumo, andamento },
      { ...resumo, id: 'v2', andamento: aberta },
      { ...resumo, id: 'v3', andamento: null, canceladaEm: HOJE },
      { ...resumo, id: 'v4', andamento: null },
    ]),
  })
  expect(await screen.findAllByText('Venda 5, 2x Toner 26A')).toHaveLength(4)
  for (const situacao of ['Paga', 'A receber', 'Cancelada', 'Sem cobrança', '1 de 3 pagas'])
    expect(screen.getByText(situacao)).toBeTruthy()
})

test('cancelar lembra de devolver o que foi pago', async () => {
  const chamadas = abrir('/vendas/v1', {
    'GET /vendas/v1': venda,
    'POST /vendas/v1/cancelamento': venda,
  })
  await clicar('Cancelar venda')
  expect(janela().getByText(/já pagou R\$\s90,00/)).toBeTruthy()
  await userEvent.click(janela().getByRole('button', { name: 'Cancelar venda' }))
  await waitFor(() => expect(enviado(chamadas)?.rota).toBe('/vendas/v1/cancelamento'))
})
test('venda cancelada não tem mais ações, só impressão', async () => {
  abrir('/vendas/v1', { 'GET /vendas/v1': { ...venda, canceladaEm: HOJE, cobrancas: [] } })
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
