import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaImpressoras } from './PaginaImpressoras'
import { PaginaModelo } from './PaginaModelo'

const hp = {
  id: 'm1',
  marca: 'HP',
  modelo: 'M402',
  colorida: false,
  quantidade: 10,
  observacoes: null,
  contagem: { disponivel: 1, locada: 4, manutencao: 2, baixada: 0 },
}
const maquina = {
  id: 'i1',
  modeloId: 'm1',
  marca: 'HP',
  modelo: 'M402',
  colorida: false,
  numeroSerie: 'S1',
  patrimonio: null,
  status: 'disponivel',
  dataCompra: null,
  valorCompraCentavos: 190050,
  observacoes: null,
}
const clicar = async (nome: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name: nome }))
const escrever = (rotulo: string, texto: string) => userEvent.type(screen.getByLabelText(rotulo), texto)
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

function abrirModelo(modelo: object = hp, rotas = {}, maquinas: object[] = [maquina]) {
  const chamadas = simularApi({
    'GET /modelos/m1': modelo,
    'GET /modelos/m1/impressoras': pagina(maquinas),
    ...rotas,
  })
  renderizar(
    <Routes>
      <Route path="/impressoras/:id" element={<PaginaModelo />} />
    </Routes>,
    { rota: '/impressoras/m1', papel: 'tecnico' },
  )
  return chamadas
}

test('a lista mostra total, locadas, em manutenção e disponíveis de cada modelo', async () => {
  simularApi({ 'GET /modelos': pagina([hp]) })
  renderizar(<PaginaImpressoras />)
  const linha = (await screen.findByText('HP M402')).closest('tr')!
  expect([...linha.querySelectorAll('td')].slice(1).map((c) => c.textContent)).toEqual(['10', '4', '2', '4'])
})
test('cadastra o modelo com a quantidade, sem número de série', async () => {
  const chamadas = simularApi({ 'GET /modelos': pagina([]), 'POST /modelos': hp })
  renderizar(<PaginaImpressoras />)
  await clicar('Novo modelo')
  await escrever('Marca', 'HP')
  await escrever('Modelo', 'M402')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toMatch('Informe a quantidade')
  await escrever('Quantidade', '10')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toEqual({
    marca: 'HP',
    modelo: 'M402',
    quantidade: 10,
    colorida: false,
    observacoes: '',
  })
})
test('no modelo, informa o número de série de uma máquina que está parada', async () => {
  const chamadas = abrirModelo(hp, { 'POST /impressoras': maquina })
  expect(await screen.findByText('3 disponíveis ainda sem número.')).toBeTruthy()
  await clicar('Informar número de série')
  await escrever('Número de série', 'S9')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    modeloId: 'm1',
    numeroSerie: 'S9',
  })
})
test('dá baixa em uma máquina; "Locada" não se escolhe à mão', async () => {
  const chamadas = abrirModelo(hp, { 'PUT /impressoras/i1': maquina })
  await clicar('S1')
  const status = within(screen.getByRole('dialog')).getByLabelText('Status')
  expect(within(status).queryByRole('option', { name: 'Locada' })).toBeNull()
  await userEvent.selectOptions(status, 'baixada')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toMatchObject({
    status: 'baixada',
    valorCompraCentavos: 190050,
  })
})
test('com todas identificadas, não oferece informar mais números', async () => {
  abrirModelo({ ...hp, quantidade: 7 })
  expect(await screen.findByRole('button', { name: 'S1' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Informar número de série' })).toBeNull()
})
