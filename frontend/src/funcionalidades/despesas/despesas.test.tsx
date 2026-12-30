import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { competenciaDe, hojeNoBrasil, somarDias, somarMeses } from '../../../../shared/dominio/data'
import { inicioSugerido } from '../../../../shared/dominio/despesa'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { opcoesDeMes } from './meses'
import { PaginaDespesas } from './PaginaDespesas'
import { PaginaDespesasFixas } from './PaginaDespesasFixas'

const HOJE = hojeNoBrasil()
const luz = {
  id: 'c1',
  descricao: 'Luz',
  categoria: 'energia',
  fornecedor: 'Companhia',
  valorCentavos: 30_000,
  observacoes: null,
  vencimento: somarDias(HOJE, 3),
  despesaFixaId: 'd1',
  competencia: '2026-05',
  ajustada: false,
  status: 'aberta',
  pagamento: null,
  motivoCancelamento: null,
  prevista: true,
}
const aluguel = {
  id: 'd1',
  descricao: 'Aluguel',
  categoria: 'aluguel',
  fornecedor: null,
  valorCentavos: 200_000,
  valorVaria: false,
  diaVencimento: 10,
  inicio: '2020-01',
  fim: null,
  ativa: true,
  observacoes: null,
}
const clicar = async (nome: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name: nome }))
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
const escrever = async (rotulo: string, texto: string) => {
  const campo = screen.getByLabelText(rotulo)
  await userEvent.clear(campo)
  await userEvent.type(campo, texto)
}
async function abrir(conta: object, rotas = {}) {
  const chamadas = simularApi({ 'GET /contas': pagina([conta]), ...rotas })
  renderizar(<PaginaDespesas />)
  await clicar(/Luz/)
  return chamadas
}

test('lista mostra o prazo e marca o valor previsto', async () => {
  simularApi({ 'GET /contas': pagina([luz]) })
  renderizar(<PaginaDespesas />)
  expect(await screen.findByText('Vence em 3 dias')).toBeTruthy()
  expect(screen.getByText('previsto')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Despesas fixas' }).getAttribute('href')).toBe('/despesas/fixas')
})
test('cadastra uma conta avulsa', async () => {
  const chamadas = simularApi({ 'GET /contas': pagina([]), 'POST /contas': luz })
  renderizar(<PaginaDespesas />)
  await clicar('Nova conta')
  await escrever('Descrição', 'Conserto')
  await escrever('Valor (R$)', '1.250,50')
  await userEvent.selectOptions(within(screen.getByRole('dialog')).getByLabelText('Categoria'), 'veiculos')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    descricao: 'Conserto',
    categoria: 'veiculos',
    valorCentavos: 125_050,
    vencimento: HOJE,
  })
})
test('valor previsto obriga a digitar o que foi pago', async () => {
  const chamadas = await abrir(luz, { 'POST /contas/c1/pagamento': luz })
  await clicar('Registrar pagamento')
  expect((await screen.findByRole('alert')).textContent).toContain('Valor inválido')
  await escrever('Valor pago (R$)', '287,50')
  await clicar('Registrar pagamento')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({
    data: HOJE,
    valorCentavos: 28_750,
    forma: 'pix',
  })
})
test('valor certo já vem preenchido', async () => {
  await abrir({ ...luz, prevista: false })
  expect(screen.getByLabelText('Valor pago (R$)')).toHaveProperty('value', '300,00')
})
test('edita uma conta a partir do detalhe', async () => {
  const chamadas = await abrir(luz, { 'PUT /contas/c1': luz })
  await clicar('Editar')
  await escrever('Valor (R$)', '290')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toMatchObject({
    descricao: 'Luz',
    valorCentavos: 29_000,
  })
})
test('cancela com motivo e reabre uma cancelada', async () => {
  const chamadas = await abrir(luz, { 'POST /contas/c1/cancelamento': luz })
  await clicar('Cancelar conta')
  await escrever('Motivo', 'Isento')
  await clicar('Cancelar conta')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({ motivo: 'Isento' })
})
test('conta paga mostra o pagamento e pode ser reaberta', async () => {
  const pagamento = { data: '2026-05-10', valorCentavos: 28_750, forma: 'boleto' }
  const chamadas = await abrir(
    { ...luz, status: 'paga', prevista: false, pagamento },
    { 'POST /contas/c1/reabertura': luz },
  )
  expect(screen.getByText(/10\/05\/2026, por Boleto/)).toBeTruthy()
  await clicar('Reabrir conta')
  await janelaFechou()
  expect(chamadas.some((c) => c.rota === '/contas/c1/reabertura')).toBe(true)
})

test('despesa fixa: o primeiro mês acompanha o dia digitado', async () => {
  const chamadas = simularApi({ 'GET /despesas-fixas': [], 'POST /despesas-fixas': aluguel })
  renderizar(<PaginaDespesasFixas />)
  await clicar('Nova despesa fixa')
  await escrever('Descrição', 'Água')
  await userEvent.click(screen.getByLabelText(/O valor muda todo mês/))
  await escrever('Valor previsto (R$)', '90')
  await escrever('Dia do vencimento', '1')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    valorVaria: true,
    valorCentavos: 9000,
    diaVencimento: 1,
    inicio: inicioSugerido(1, HOJE),
    fim: null,
    ativa: true,
  })
})
test('despesa fixa: soma só as ativas e permite desativar', async () => {
  const antiga = { ...aluguel, id: 'd2', descricao: 'Sala antiga', ativa: false }
  const chamadas = simularApi({ 'GET /despesas-fixas': [aluguel, antiga], 'PUT /despesas-fixas/d1': aluguel })
  renderizar(<PaginaDespesasFixas />)
  expect((await screen.findByText(/Total por mês/)).textContent).toMatch(/2\.000,00/)
  await clicar(/^Aluguel/)
  await userEvent.click(screen.getByLabelText('Ativa'))
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toMatchObject({ ativa: false, inicio: '2020-01' })
})
test('opções de mês incluem o valor já salvo, sem repetir', () => {
  const atual = competenciaDe(HOJE)
  expect(opcoesDeMes(atual, '2020-01').slice(0, 2)).toEqual([
    ['2020-01', '01/2020'],
    [atual, expect.any(String)],
  ])
  expect(opcoesDeMes(atual, somarMeses(atual, 1))).toHaveLength(60)
})
