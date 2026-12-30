import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { lerNumeros, numerosParaTexto } from './numeros'
import { PaginaImpressoras } from './PaginaImpressoras'

const hp = {
  id: 'i1',
  numeroSerie: 'S1',
  patrimonio: null,
  marca: 'HP',
  modelo: 'M428',
  colorida: false,
  status: 'locada',
  contadorPb: 1200,
  contadorCor: 0,
  dataCompra: null,
  valorCompraCentavos: 190050,
  observacoes: null,
}

test('números: ida e volta entre texto e valores', () => {
  const texto = numerosParaTexto({ contadorPb: 1200, contadorCor: 5, valorCompraCentavos: 190050 })
  expect(texto.valorCompraCentavos).toBe('1.900,50')
  expect(lerNumeros(texto, true)).toEqual({ contadorPb: 1200, contadorCor: 5, valorCompraCentavos: 190050 })
  expect(lerNumeros(texto, false).contadorCor).toBe(0)
  expect(lerNumeros(numerosParaTexto(), true)).toEqual({
    contadorPb: 0,
    contadorCor: 0,
    valorCompraCentavos: null,
  })
})
test('números: aponta o campo com erro', () => {
  const base = numerosParaTexto()
  expect(() => lerNumeros({ ...base, contadorPb: 'dez' }, false)).toThrow('só números')
  expect(() => lerNumeros({ ...base, valorCompraCentavos: '1,2,3' }, false)).toThrow(
    'Valor da compra inválido',
  )
})
test('filtra pelo status do endereço', async () => {
  const chamadas = simularApi({ 'GET /impressoras': pagina([hp]) })
  renderizar(<PaginaImpressoras />, { rota: '/impressoras?status=locada' })
  expect(await screen.findByText('S1')).toBeTruthy()
  expect(chamadas[0]!.rota).toBe('/impressoras?status=locada')
})
test('altera uma impressora convertendo os números digitados', async () => {
  const chamadas = simularApi({ 'GET /impressoras': pagina([hp]), 'PUT /impressoras/i1': hp })
  renderizar(<PaginaImpressoras />, { papel: 'tecnico' })
  await userEvent.click(await screen.findByRole('button', { name: /M428/ }))
  await userEvent.selectOptions(within(screen.getByRole('dialog')).getByLabelText('Status'), 'manutencao')
  const contador = screen.getByLabelText('Contador inicial P&B')
  await userEvent.clear(contador)
  await userEvent.type(contador, '1.500')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toMatchObject({
    status: 'manutencao',
    contadorPb: 1500,
    valorCompraCentavos: 190050,
  })
})
