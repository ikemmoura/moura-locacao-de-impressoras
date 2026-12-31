import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { competenciaDe, hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaCobrancas } from './PaginaCobrancas'
import { PaginaTodasCobrancas } from './PaginaTodasCobrancas'

const cobranca = {
  id: 'b1',
  contratoId: 'c1',
  contratoNumero: 7,
  ordemId: null,
  ordemNumero: null,
  vendaId: null,
  vendaNumero: null,
  parcela: 1,
  parcelas: 1,
  clienteNome: 'Escola Sol',
  competencia: '2020-04',
  vencimento: '2020-05-10',
  totalCentavos: 30_000,
  status: 'aberta',
  pagamento: null,
  motivoCancelamento: null,
  itens: [{ descricao: 'HP M428, série S1', valorCentavos: 30_000 }],
}
const paga = {
  ...cobranca,
  status: 'paga',
  pagamento: { data: '2020-05-09', valorCentavos: 30_000, forma: 'pix' },
}

async function abrir(detalhe: object, rotas = {}) {
  const chamadas = simularApi({ 'GET /cobrancas': pagina([detalhe]), 'GET /cobrancas/b1': detalhe, ...rotas })
  renderizar(<PaginaTodasCobrancas />)
  await userEvent.click(await screen.findByRole('button', { name: /Escola Sol/ }))
  await screen.findByRole('dialog')
  return chamadas
}
const clicar = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

const MES = competenciaDe(hojeNoBrasil())
const fixa = {
  impressora: 'HP M402',
  numeroSerie: 'S1',
  setor: null,
  instalacaoIds: ['i1'],
  itens: [{ descricao: 'HP M402, série S1', valorCentavos: 30_000 }],
  motivo: null,
  leitura: null,
}
const semContador = {
  ...fixa,
  numeroSerie: 'S9',
  setor: 'Saúde',
  instalacaoIds: ['i9'],
  itens: [],
  motivo: 'Falta o contador',
  leitura: { instalacaoId: 'i9', anterior: 1000, atual: null, cobrada: false },
}
const sol = {
  contratoId: 'c1',
  contratoNumero: 7,
  clienteNome: 'Escola Sol',
  impressoras: [fixa, semContador],
  cobrancas: [] as object[],
}
const lua = { ...sol, contratoId: 'c2', clienteNome: 'Lua', impressoras: [], cobrancas: [cobranca] }

function abrirMes(contratos: object[], rotas = {}) {
  const chamadas = simularApi({ 'GET /cobrancas/mes': contratos, 'GET /cobrancas/b1': cobranca, ...rotas })
  renderizar(<PaginaCobrancas />)
  return chamadas
}
const cartaoDe = async (cliente: string) =>
  within((await screen.findByRole('heading', { name: cliente })).closest('li')!)

test('o mês mostra o que está pronto e as impressoras sem contador', async () => {
  const chamadas = abrirMes([sol, lua])
  const cartao = await cartaoDe('Escola Sol')
  expect(cartao.getByText('HP M402, série S9')).toBeTruthy()
  expect(cartao.getByText('Falta o contador')).toBeTruthy()
  expect(cartao.getByText(/300,00/)).toBeTruthy()
  expect(screen.getByText(/Pronto para cobrar: .*300,00/)).toBeTruthy()
  expect(screen.getByText(/Falta o contador de 1 impressora/)).toBeTruthy()
  expect(chamadas[0]!.rota).toBe(`/cobrancas/mes?competencia=${MES}`)
})
test('gera de uma vez o que está pronto', async () => {
  const chamadas = abrirMes([sol], { 'POST /cobrancas/geracao': { geradas: 1 } })
  await userEvent.click(await screen.findByRole('button', { name: 'Gerar 1 cobrança' }))
  expect(await screen.findByText('Cobranças geradas: 1')).toBeTruthy()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({ competencia: MES })
})
test('sem nada pronto, não gera', async () => {
  abrirMes([{ ...sol, impressoras: [semContador] }])
  expect(await screen.findByText('Nada pronto para gerar')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Gerar/ })).toBeNull()
})
test('o contador é digitado na própria linha da impressora', async () => {
  const chamadas = abrirMes([sol], { 'PUT /leituras': {} })
  await userEvent.type(await screen.findByLabelText('Contador'), '1500{Enter}')
  await expect
    .poll(() => chamadas.find((c) => c.metodo === 'PUT')?.corpo)
    .toEqual({ instalacaoId: 'i9', competencia: MES, contador: 1500 })
  // O mês é recalculado com o contador novo.
  await expect.poll(() => chamadas.filter((c) => c.rota.startsWith('/cobrancas/mes')).length).toBe(2)
})
test('"Recebido" abre o recebimento já preenchido', async () => {
  const chamadas = abrirMes([lua], { 'POST /cobrancas/b1/pagamento': paga })
  await userEvent.click(await screen.findByRole('button', { name: 'Recebido' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Registrar recebimento' }))
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({ valorCentavos: 30_000 })
})
test('filtra por cliente e pelo que falta', async () => {
  abrirMes([sol, lua])
  await cartaoDe('Lua')
  const clientes = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent)
  await userEvent.selectOptions(screen.getByLabelText('Mostrar'), 'Falta o contador')
  expect(clientes()).toEqual(['Escola Sol'])
  await userEvent.selectOptions(screen.getByLabelText('Mostrar'), 'Falta receber')
  expect(clientes()).toEqual(['Lua'])
  await userEvent.type(screen.getByLabelText('Buscar cliente'), 'sol')
  expect(await screen.findByText('Nenhum cliente nesta situação.')).toBeTruthy()
})
test('recebe com o valor da cobrança já preenchido', async () => {
  const chamadas = await abrir(cobranca, { 'POST /cobrancas/b1/pagamento': paga })
  await userEvent.selectOptions(screen.getByLabelText('Forma'), 'boleto')
  await clicar('Registrar recebimento')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({
    data: hojeNoBrasil(),
    valorCentavos: 30_000,
    forma: 'boleto',
  })
})
test('cancela informando o motivo', async () => {
  const chamadas = await abrir(cobranca, { 'POST /cobrancas/b1/cancelamento': cobranca })
  await clicar('Cancelar cobrança')
  await userEvent.type(screen.getByLabelText('Motivo'), 'Valor errado')
  await clicar('Cancelar cobrança')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({ motivo: 'Valor errado' })
})
test('desfaz um recebimento', async () => {
  const chamadas = await abrir(paga, { 'POST /cobrancas/b1/reabertura': cobranca })
  expect(screen.getByText(/09\/05\/2020/)).toBeTruthy()
  await clicar('Desfazer recebimento')
  await janelaFechou()
  expect(chamadas.some((c) => c.rota === '/cobrancas/b1/reabertura')).toBe(true)
})
test('cancelada mostra o motivo e não tem ações', async () => {
  await abrir({ ...cobranca, status: 'cancelada', motivoCancelamento: 'Valor errado' })
  expect(screen.getByText(/Valor errado/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: /recebimento|Cancelar/ })).toBeNull()
})
test('mostra o subtotal de cada setor', async () => {
  const item = (setor: string, valorCentavos: number) => ({ descricao: 'HP', setor, valorCentavos })
  await abrir({ ...cobranca, itens: [item('Saúde', 10_000), item('Educação', 15_000), item('Saúde', 5000)] })
  const titulos = screen.getAllByRole('heading', { level: 3 }).map((t) => t.textContent!.replace(/\s/g, ' '))
  expect(titulos.slice(0, 2)).toEqual(['EducaçãoR$ 150,00', 'SaúdeR$ 150,00'])
})

test('a cobrança de uma ordem de serviço leva até ela', async () => {
  const daOrdem = {
    contratoId: null,
    contratoNumero: null,
    competencia: null,
    ordemId: 'o1',
    ordemNumero: 12,
  }
  await abrir({ ...cobranca, ...daOrdem })
  const link = within(screen.getByRole('dialog')).getByRole('link', { name: 'Ordem de serviço 12' })
  expect(link.getAttribute('href')).toBe('/ordens/o1')
  await clicar('Cancelar cobrança')
  expect(screen.getByText('Para cobrar de novo, reabra a ordem de serviço.')).toBeTruthy()
})

test('a cobrança de uma venda leva até ela', async () => {
  const daVenda = { contratoId: null, contratoNumero: null, competencia: null, vendaId: 'v1', vendaNumero: 5 }
  await abrir({ ...cobranca, ...daVenda })
  const link = within(screen.getByRole('dialog')).getByRole('link', { name: 'Venda 5' })
  expect(link.getAttribute('href')).toBe('/vendas/v1')
  await clicar('Cancelar cobrança')
  expect(screen.getByText(/cancele a venda/)).toBeTruthy()
})
