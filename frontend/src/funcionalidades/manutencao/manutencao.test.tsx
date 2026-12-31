import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaManutencao } from './PaginaManutencao'
import { PaginaManutencoes } from './PaginaManutencoes'

const HOJE = hojeNoBrasil()
const chamado = {
  id: 'c1',
  numero: 7,
  impressoraId: 'i1',
  instalacaoId: null,
  problema: 'Atolando papel',
  abertaEm: '2026-05-10',
  status: 'aberta',
  conclusao: null,
  motivoCancelamento: null,
  impressora: 'HP M402',
  numeroSerie: 'S1',
  clienteNome: null,
  local: null,
  setor: null,
  custoPecasCentavos: 8000,
  statusImpressora: 'manutencao',
  pecas: [{ movimentoId: 'm1', produto: 'Rolo', quantidade: 2, custoCentavos: 4000 }],
  custoDaImpressoraCentavos: 30_000,
}
const noCliente = { clienteNome: 'Padaria Sol', local: 'Matriz', setor: 'Caixa', statusImpressora: 'locada' }

const clicar = async (nome: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name: nome }))
const escrever = (rotulo: string, texto: string) => userEvent.type(screen.getByLabelText(rotulo), texto)
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

function abrirChamado(parte: object = {}, rotas = {}) {
  const chamadas = simularApi({ 'GET /manutencoes/c1': { ...chamado, ...parte }, ...rotas })
  renderizar(
    <Routes>
      <Route path="/manutencoes/:id" element={<PaginaManutencao />} />
    </Routes>,
    { rota: '/manutencoes/c1', papel: 'tecnico' },
  )
  return chamadas
}

test('a lista mostra onde está a impressora', async () => {
  simularApi({ 'GET /manutencoes': pagina([chamado, { ...chamado, ...noCliente, id: 'c2', numero: 8 }]) })
  renderizar(<PaginaManutencoes />)
  expect(await screen.findByText('Conosco')).toBeTruthy()
  expect(screen.getByText('Padaria Sol')).toBeTruthy()
  expect(screen.getByText('Caixa')).toBeTruthy()
})
test('abre um chamado', async () => {
  const chamadas = simularApi({
    'GET /manutencoes': pagina([]),
    'GET /impressoras': pagina([{ id: 'i1', marca: 'HP', modelo: 'M402', numeroSerie: 'S1' }]),
    'POST /manutencoes': chamado,
  })
  renderizar(<PaginaManutencoes />)
  await clicar('Abrir chamado')
  await clicar('HP M402, série S1')
  await escrever('Problema', 'Atolando papel')
  await clicar('Abrir')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toEqual({
    impressoraId: 'i1',
    problema: 'Atolando papel',
    abertaEm: HOJE,
  })
})
test('usa e devolve peças', async () => {
  const rolo = { id: 'rolo', nome: 'Rolo', saldo: 5 }
  const chamadas = abrirChamado(
    {},
    {
      'GET /estoque': pagina([rolo]),
      'POST /manutencoes/c1/pecas': chamado,
      'POST /manutencoes/c1/pecas/m1/devolucao': chamado,
    },
  )
  await clicar('Usar peça')
  await clicar('Rolo, saldo 5')
  await clicar('Tirar do estoque')
  await janelaFechou()
  await clicar('Devolver Rolo')
  await waitFor(() =>
    expect(chamadas.filter((c) => c.metodo === 'POST').map((c) => c.corpo)).toEqual([
      { produtoId: 'rolo', quantidade: 1 },
      {},
    ]),
  )
})
test('conclui dizendo para onde vai a impressora que estava parada', async () => {
  const chamadas = abrirChamado({}, { 'POST /manutencoes/c1/conclusao': chamado })
  await clicar('Concluir')
  await escrever('O que foi feito', 'Sem conserto')
  await userEvent.selectOptions(screen.getByLabelText('A impressora fica'), 'baixada')
  await userEvent.click(screen.getAllByRole('button', { name: 'Concluir' }).at(-1)!)
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toEqual({
    concluidaEm: HOJE,
    solucao: 'Sem conserto',
    custoServicoCentavos: 0,
    destino: 'baixada',
  })
})
test('com a impressora no cliente, não pergunta o destino', async () => {
  abrirChamado(noCliente)
  expect(await screen.findByText('Matriz, setor Caixa')).toBeTruthy()
  await clicar('Concluir')
  expect(screen.queryByLabelText('A impressora fica')).toBeNull()
})
test('concluído: soma os custos, trava as peças e pode ser reaberto', async () => {
  const conclusao = { concluidaEm: '2026-05-12', solucao: 'Trocado o rolo', custoServicoCentavos: 5000 }
  const chamadas = abrirChamado(
    { status: 'concluida', conclusao },
    { 'POST /manutencoes/c1/reabertura': chamado },
  )
  expect(await screen.findByText('Trocado o rolo')).toBeTruthy()
  expect(screen.getByText(/130,00/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Usar peça' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Devolver Rolo' })).toBeNull()
  await clicar('Reabrir')
  await waitFor(() => expect(chamadas.some((c) => c.metodo === 'POST')).toBe(true))
})
test('cancela com motivo e mostra a recusa', async () => {
  const recusa = { status: 409, corpo: { erro: 'Devolva as peças ao estoque antes de cancelar' } }
  abrirChamado({}, { 'POST /manutencoes/c1/cancelamento': recusa })
  await clicar('Cancelar chamado')
  await escrever('Motivo', 'Engano')
  await userEvent.click(screen.getAllByRole('button', { name: 'Cancelar chamado' }).at(-1)!)
  expect((await screen.findByRole('alert')).textContent).toMatch('Devolva as peças')
})
