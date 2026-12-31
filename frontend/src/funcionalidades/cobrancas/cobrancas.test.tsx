import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { competenciaDe, hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaCobrancas } from './PaginaCobrancas'

const cobranca = {
  id: 'b1',
  contratoId: 'c1',
  contratoNumero: 7,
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
  renderizar(<PaginaCobrancas />)
  await userEvent.click(await screen.findByRole('button', { name: /Escola Sol/ }))
  await screen.findByRole('dialog')
  return chamadas
}
const clicar = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

test('gera o mês atual e lista as impressoras que faltam', async () => {
  const pendencia = {
    contratoId: 'c2',
    contratoNumero: 8,
    clienteNome: 'Lua',
    motivo: 'Falta a leitura do mês',
    faltaLeitura: true,
    impressoras: [{ impressora: 'HP M402', numeroSerie: 'S9', setor: 'Saúde', local: null }],
  }
  const chamadas = simularApi({
    'GET /cobrancas': pagina([]),
    'POST /cobrancas/geracao': { geradas: 3, pendencias: [pendencia] },
  })
  renderizar(<PaginaCobrancas />)
  await clicar('Gerar cobranças')
  expect(await screen.findByText('Cobranças geradas: 3')).toBeTruthy()
  expect(screen.getByText('HP M402, série S9, Saúde')).toBeTruthy()
  expect(screen.getByRole('link', { name: /Lua/ }).getAttribute('href')).toBe('/contratos/c2')
  const competencia = competenciaDe(hojeNoBrasil())
  const leituras = screen.getByRole('link', { name: /Informar as leituras/ })
  expect(leituras.getAttribute('href')).toBe(`/leituras?mes=${competencia}`)
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({ competencia })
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
