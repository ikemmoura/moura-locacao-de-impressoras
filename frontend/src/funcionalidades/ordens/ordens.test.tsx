import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { expect, test, vi } from 'vitest'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaOrdem } from './PaginaOrdem'
import { PaginaOrdens } from './PaginaOrdens'

const HOJE = hojeNoBrasil()
const toner = { id: 't1', nome: 'Toner 26A', avisarEm: 0, saldo: 3, precoCentavos: null }
const recepcao = { equipamento: 'Notebook Dell', numeroSerie: 'AB1', defeito: 'Não liga', observacoes: null }
const nova = {
  ...recepcao,
  id: 'o1',
  numero: 12,
  clienteId: 'c1',
  servico: null,
  pecas: [],
  maoDeObraCentavos: 0,
  status: 'aberta',
  abertaEm: '2026-05-10',
  entregueEm: null,
  versao: 1,
  cliente: {
    nome: 'Escola Sol',
    documento: '11222333000181',
    telefone: '54 9999',
    enderecos: [{ id: 'e', logradouro: 'Rua A', numero: '10', cidade: 'Lagoa', uf: 'RS' }],
  },
  cobrancas: [],
}
const feita = {
  ...nova,
  servico: 'Troca da fonte',
  maoDeObraCentavos: 8000,
  pecas: [{ produtoId: 't1', descricao: 'Toner 26A', quantidade: 2, valorCentavos: 5000 }],
}

function abrir(rota: string, respostas: object) {
  const chamadas = simularApi({ ...respostas })
  renderizar(
    <Routes>
      <Route path="/ordens" element={<PaginaOrdens />} />
      <Route path="/ordens/:id" element={<PaginaOrdem />} />
    </Routes>,
    { rota },
  )
  return chamadas
}
const abrirOrdem = async (ordem: object, respostas: object = {}) => {
  const chamadas = abrir('/ordens/o1', { 'GET /ordens/o1': ordem, ...respostas })
  await screen.findByRole('heading', { name: 'Escola Sol' })
  return chamadas
}
const clicar = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const janela = () => within(screen.getByRole('dialog'))
const folha = () => within(screen.getByRole('article', { name: 'Folha para impressão' }))
const enviado = (chamadas: ReturnType<typeof simularApi>) => chamadas.find((c) => c.metodo !== 'GET')

test('lista as ordens e abre uma nova só com o essencial', async () => {
  const resumo = { ...nova, clienteNome: 'Escola Sol', totalCentavos: 0 }
  const chamadas = abrir('/ordens', {
    'GET /ordens': pagina([resumo]),
    'GET /clientes': pagina([{ id: 'c1', nome: 'Escola Sol' }]),
    'POST /ordens': nova,
    'GET /ordens/o1': nova,
  })
  expect(await screen.findByText('Ordem 12, Notebook Dell')).toBeTruthy()
  await clicar('Nova ordem')
  await clicar('Abrir ordem')
  expect((await janela().findByRole('alert')).textContent).toBe('Escolha o cliente')
  await userEvent.click(janela().getByLabelText('Cliente'))
  await userEvent.click(await janela().findByRole('button', { name: 'Escola Sol' }))
  await userEvent.type(janela().getByLabelText('Equipamento'), 'Notebook Dell')
  await userEvent.type(janela().getByLabelText('Defeito relatado'), 'Não liga')
  await clicar('Abrir ordem')
  expect(await screen.findByText('Ainda não preenchido.')).toBeTruthy()
  expect(enviado(chamadas)!.corpo).toMatchObject({ clienteId: 'c1', equipamento: 'Notebook Dell' })
})
test('sem ordens, explica a lista vazia', async () => {
  abrir('/ordens', { 'GET /ordens': pagina([]) })
  expect(await screen.findByText('Nenhuma ordem em andamento.')).toBeTruthy()
})

test('preenche o serviço, com peças do estoque e o total ao digitar', async () => {
  const chamadas = await abrirOrdem(nova, { 'GET /estoque': pagina([toner]), 'PUT /ordens/o1': feita })
  await clicar('Preencher serviço')
  await userEvent.type(janela().getByLabelText('Serviço feito'), 'Troca da fonte')
  await userEvent.type(janela().getByLabelText('Mão de obra (R$)'), '80')
  await clicar('Adicionar peça')
  await clicar('Salvar')
  expect((await janela().findByRole('alert')).textContent).toBe('Peça 1: Escolha o produto')
  await userEvent.click(janela().getByLabelText('Peça'))
  await userEvent.click(await janela().findByRole('button', { name: 'Toner 26A (3 em estoque)' }))
  await userEvent.type(janela().getByLabelText('Preço de cada (R$)'), '50,00')
  expect(janela().getByRole('status').textContent).toMatch('130,00')
  await clicar('Salvar')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(enviado(chamadas)!.corpo).toMatchObject({
    equipamento: 'Notebook Dell',
    servico: 'Troca da fonte',
    maoDeObraCentavos: 8000,
    pecas: [{ produtoId: 't1', quantidade: 1, valorCentavos: 5000 }],
  })
})
test('falta no estoque aponta a peça certa', async () => {
  const recusa = { status: 409, corpo: { erro: 'Só há 1 em estoque', campo: 'pecas.0.quantidade' } }
  await abrirOrdem(feita, { 'PUT /ordens/o1': recusa })
  await clicar('Preencher serviço')
  await clicar('Salvar')
  expect((await janela().findByRole('alert')).textContent).toBe('Peça 1: Só há 1 em estoque')
  expect(janela().getByLabelText('Quantidade').getAttribute('aria-invalid')).toBe('true')
})

test('marca como pronta', async () => {
  const chamadas = await abrirOrdem(nova, { 'POST /ordens/o1/situacao': nova })
  await clicar('Marcar como pronta')
  await waitFor(() => expect(enviado(chamadas)?.corpo).toEqual({ status: 'pronta' }))
})
test('entrega já paga, com o valor preenchido', async () => {
  const chamadas = await abrirOrdem(feita, { 'POST /ordens/o1/entrega': feita })
  await clicar('Entregar')
  await userEvent.click(janela().getByRole('button', { name: 'Entregar' }))
  await waitFor(() =>
    expect(enviado(chamadas)?.corpo).toEqual({
      pagamento: { data: HOJE, valorCentavos: 18_000, forma: 'pix' },
    }),
  )
})
test('entrega para pagar depois, com o vencimento', async () => {
  const chamadas = await abrirOrdem(feita, { 'POST /ordens/o1/entrega': feita })
  await clicar('Entregar')
  await userEvent.selectOptions(janela().getByLabelText('Pagamento'), 'depois')
  await userEvent.click(janela().getByRole('button', { name: 'Entregar' }))
  await waitFor(() => expect(enviado(chamadas)?.corpo).toEqual({ vencimento: HOJE, parcelas: 1 }))
})
test('entrega parcelada, mostrando cada parcela', async () => {
  const chamadas = await abrirOrdem(feita, { 'POST /ordens/o1/entrega': feita })
  await clicar('Entregar')
  await userEvent.selectOptions(janela().getByLabelText('Pagamento'), 'depois')
  await userEvent.selectOptions(janela().getByLabelText('Parcelas'), '4')
  const previstas = within(janela().getByRole('list', { name: 'Parcelas previstas' }))
  expect(previstas.getAllByText(/45,00/)).toHaveLength(4)
  await userEvent.click(janela().getByRole('button', { name: 'Entregar' }))
  await waitFor(() => expect(enviado(chamadas)?.corpo).toEqual({ vencimento: HOJE, parcelas: 4 }))
})
test('sem valor, entrega sem falar em pagamento', async () => {
  const chamadas = await abrirOrdem(nova, { 'POST /ordens/o1/entrega': nova })
  await clicar('Entregar')
  expect(janela().getByText('Esta ordem não tem valor a cobrar.')).toBeTruthy()
  await userEvent.click(janela().getByRole('button', { name: 'Entregar' }))
  await waitFor(() => expect(enviado(chamadas)?.corpo).toEqual({}))
})
test('cancelar avisa que as peças voltam', async () => {
  const chamadas = await abrirOrdem(feita, { 'POST /ordens/o1/cancelamento': feita })
  await clicar('Cancelar')
  expect(janela().getByText(/voltam para o estoque/)).toBeTruthy()
  await clicar('Cancelar ordem')
  await waitFor(() => expect(enviado(chamadas)?.rota).toBe('/ordens/o1/cancelamento'))
})

const aReceber = {
  id: 'b1',
  parcela: 1,
  parcelas: 1,
  status: 'aberta',
  vencimento: '2026-06-10',
  totalCentavos: 18_000,
  pagamento: null,
}
const entregue = {
  ...feita,
  status: 'entregue',
  entregueEm: '2026-05-12',
  cobrancas: [aReceber],
}
test('entregue mostra o que falta receber e pode ser reaberta', async () => {
  const chamadas = await abrirOrdem(entregue, { 'POST /ordens/o1/reabertura': feita })
  expect(screen.getByText(/vence em 10\/06\/2026/)).toBeTruthy()
  const link = screen.getByRole('link', { name: 'Ver em Cobranças' })
  expect(link.getAttribute('href')).toBe('/cobrancas/todas?q=Escola%20Sol')
  expect(screen.queryByRole('button', { name: 'Preencher serviço' })).toBeNull()
  await clicar('Reabrir')
  await userEvent.click(janela().getByRole('button', { name: 'Reabrir' }))
  await waitFor(() => expect(enviado(chamadas)?.rota).toBe('/ordens/o1/reabertura'))
})
test('parcelada, lista as parcelas na tela e no papel', async () => {
  const metade = { ...aReceber, parcelas: 2, totalCentavos: 9000, vencimento: '2999-06-10' }
  await abrirOrdem({ ...entregue, cobrancas: [metade, { ...metade, id: 'b2', parcela: 2 }] })
  expect(screen.getByRole('heading', { name: 'Parcelas' })).toBeTruthy()
  expect(folha().getByRole('row', { name: /Parcela 2 de 2.*90,00/ })).toBeTruthy()
})

test('a folha impressa tem a logo, os dados e as assinaturas', async () => {
  const imprimir = vi.fn()
  vi.stubGlobal('print', imprimir)
  await abrirOrdem(feita)
  await clicar('Imprimir')
  expect(imprimir).toHaveBeenCalledOnce()
  expect(document.title).toBe('Ordem de serviço 12')
  expect(folha().getByAltText(/Moura/)).toBeTruthy()
  for (const texto of [
    'Escola Sol',
    'CPF/CNPJ: 11.222.333/0001-81',
    'Rua A, 10, Lagoa/RS',
    'Número de série: AB1',
    'Não liga',
    'Troca da fonte',
    'Assinatura do cliente',
  ])
    expect(folha().getByText(texto)).toBeTruthy()
  expect(folha().getByRole('row', { name: /Total/ }).textContent).toMatch('180,00')
})
test('na chegada, a folha sai sem valores', async () => {
  await abrirOrdem(nova)
  expect(folha().getByText('Serviço feito')).toBeTruthy()
  expect(folha().queryByText('Valores')).toBeNull()
})
