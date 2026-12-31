import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { renderizar, simularApi } from '../../compartilhado/testes'
import { CampoDeContador } from './CampoDeContador'

const leitura = { instalacaoId: 'i1', anterior: 1000, atual: null, cobrada: false }
const abrir = (parte: object = {}) =>
  renderizar(<CampoDeContador leitura={{ ...leitura, ...parte }} competencia="2026-05" />)
const salvar = () => userEvent.click(screen.getByRole('button', { name: 'Salvar' }))

test('salva o contador do mês', async () => {
  const chamadas = simularApi({ 'PUT /leituras': {} })
  abrir()
  expect(screen.getByText('Anterior: 1.000')).toBeTruthy()
  await userEvent.type(screen.getByLabelText('Contador'), '1.500')
  await salvar()
  await expect
    .poll(() => chamadas[0]?.corpo)
    .toEqual({ instalacaoId: 'i1', competencia: '2026-05', contador: 1500 })
})
test('mostra o erro na própria impressora', async () => {
  simularApi({ 'PUT /leituras': { status: 400, corpo: { erro: 'Menor que o anterior' } } })
  abrir()
  await salvar()
  expect((await screen.findByRole('alert')).textContent).toContain('Digite o contador')
  await userEvent.type(screen.getByLabelText('Contador'), '5')
  await salvar()
  expect(await screen.findByText('Menor que o anterior')).toBeTruthy()
})
test('contador já cobrado não pode mudar', () => {
  abrir({ cobrada: true, atual: 1500 })
  expect(screen.getByText('Já cobrada')).toBeTruthy()
  expect(screen.getByLabelText('Contador')).toHaveProperty('disabled', true)
})
