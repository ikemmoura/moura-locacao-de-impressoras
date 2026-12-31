import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { competenciaDe, hojeNoBrasil, somarMeses } from '../../../../shared/dominio/data'
import { renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaLeituras } from './PaginaLeituras'

const MES = competenciaDe(hojeNoBrasil())
const leitura = {
  instalacaoId: 'i1',
  clienteNome: 'Escola Sol',
  impressora: 'HP M428',
  numeroSerie: 'S1',
  local: 'Matriz',
  setor: 'Educação',
  colorida: false,
  cobrada: false,
  anterior: { pb: 1000, cor: 7 },
  atual: null,
}

test('técnico registra a leitura; em impressora P&B o contador colorido não muda', async () => {
  const chamadas = simularApi({ 'GET /leituras': [leitura], 'PUT /leituras': {} })
  renderizar(<PaginaLeituras />, { papel: 'tecnico' })
  expect(await screen.findByText('Faltam 1 de 1 leituras.')).toBeTruthy()
  expect(screen.getByText('HP M428, série S1, Matriz, setor Educação')).toBeTruthy()
  expect(screen.queryByLabelText('Contador colorido')).toBeNull()
  await userEvent.type(screen.getByLabelText('Contador P&B'), '1.500')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await expect
    .poll(() => chamadas.find((c) => c.metodo === 'PUT')?.corpo)
    .toEqual({
      instalacaoId: 'i1',
      competencia: MES,
      contador: { pb: 1500, cor: 7 },
    })
})
test('mostra o erro na própria impressora', async () => {
  simularApi({
    'GET /leituras': [leitura],
    'PUT /leituras': { status: 400, corpo: { erro: 'Menor que o anterior' } },
  })
  renderizar(<PaginaLeituras />)
  await userEvent.click(await screen.findByRole('button', { name: 'Salvar' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Digite o contador')
  await userEvent.type(screen.getByLabelText('Contador P&B'), '5')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(await screen.findByText('Menor que o anterior')).toBeTruthy()
})
test('leitura já cobrada não pode mudar', async () => {
  simularApi({ 'GET /leituras': [{ ...leitura, cobrada: true, atual: { pb: 1500, cor: 7 } }] })
  renderizar(<PaginaLeituras />)
  expect(await screen.findByText('Já cobrada')).toBeTruthy()
  expect(screen.getByLabelText('Contador P&B')).toHaveProperty('disabled', true)
})
test('navega entre os meses, sem passar do atual', async () => {
  const chamadas = simularApi({ 'GET /leituras': [] })
  renderizar(<PaginaLeituras />)
  expect(screen.getByRole('button', { name: 'Próximo mês' })).toHaveProperty('disabled', true)
  await userEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
  await expect.poll(() => chamadas.at(-1)!.rota).toBe(`/leituras?competencia=${somarMeses(MES, -1)}`)
})
test('abre no mês do endereço, vindo das cobranças', async () => {
  const chamadas = simularApi({ 'GET /leituras': [] })
  renderizar(<PaginaLeituras />, { rota: '/leituras?mes=2020-04' })
  await screen.findByText(/Nenhuma impressora/)
  expect(chamadas[0]!.rota).toBe('/leituras?competencia=2020-04')
})
