import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaEstoque } from './PaginaEstoque'
import { PaginaProduto } from './PaginaProduto'

const HOJE = hojeNoBrasil()
const toner = {
  id: 't1',
  nome: 'Toner 26A',
  categoria: 'toner',
  serveEm: 'HP M402',
  avisarEm: 2,
  observacoes: null,
  ativo: true,
  saldo: 2,
  custoCentavos: 12_000,
}
const saida = {
  id: 'm1',
  produtoId: 't1',
  tipo: 'saida',
  quantidade: -1,
  custoCentavos: 12_000,
  data: '2026-05-10',
  impressoraId: 'i1',
  manutencaoId: null,
  devolucaoDe: null,
  observacao: null,
  impressora: 'HP M402, série S1',
  manutencaoNumero: null,
  devolvido: false,
}
const hp = { id: 'i1', marca: 'HP', modelo: 'M402', numeroSerie: 'S1' }

const clicar = async (nome: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name: nome }))
const escrever = (rotulo: string, texto: string) => userEvent.type(screen.getByLabelText(rotulo), texto)
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

function abrirProduto(rotas = {}, movimentos: object[] = []) {
  const chamadas = simularApi({
    'GET /estoque/t1': toner,
    'GET /estoque/t1/movimentos': pagina(movimentos),
    ...rotas,
  })
  renderizar(
    <Routes>
      <Route path="/estoque/:id" element={<PaginaProduto />} />
    </Routes>,
    { rota: '/estoque/t1' },
  )
  return chamadas
}

test('a lista marca o que está acabando', async () => {
  simularApi({ 'GET /estoque': pagina([toner, { ...toner, id: 't2', nome: 'Papel A4', saldo: 30 }]) })
  renderizar(<PaginaEstoque />)
  const linha = (await screen.findByText('Toner 26A')).closest('tr')!
  expect(within(linha).getByText('Acabando')).toBeTruthy()
  expect(within(screen.getByText('Papel A4').closest('tr')!).queryByText('Acabando')).toBeNull()
})
test('cadastra um produto, com o aviso opcional', async () => {
  const chamadas = simularApi({ 'GET /estoque': pagina([]), 'POST /estoque': toner })
  renderizar(<PaginaEstoque />)
  await clicar('Novo produto')
  await escrever('Nome', 'Toner 26A')
  await escrever('Avisar quando chegar a', 'dois')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toMatch('só números')
  await userEvent.clear(screen.getByLabelText('Avisar quando chegar a'))
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toMatchObject({ nome: 'Toner 26A', avisarEm: 0 })
})
test('registra a compra com o custo de cada unidade', async () => {
  const chamadas = abrirProduto({ 'POST /estoque/t1/compras': toner })
  await clicar('Compra')
  await escrever('Quantidade comprada', '10')
  await escrever('Custo de cada unidade (R$)', '119,90')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toEqual({
    quantidade: 10,
    custoCentavos: 11_990,
    data: HOJE,
    observacao: '',
  })
})
test('registra a saída para uma impressora', async () => {
  const chamadas = abrirProduto({ 'POST /estoque/t1/saidas': toner, 'GET /impressoras': pagina([hp]) })
  await clicar('Saída')
  await escrever('Quantidade retirada', '1')
  await clicar('HP M402, série S1')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toMatchObject({
    quantidade: 1,
    impressoraId: 'i1',
  })
})
test('a contagem envia o total da prateleira e mostra a recusa da API', async () => {
  const recusa = { status: 400, corpo: { erro: 'O saldo já é este', campo: 'contado' } }
  const chamadas = abrirProduto({ 'POST /estoque/t1/contagens': recusa })
  await clicar('Contar')
  await escrever('Quantidade contada', '2')
  await clicar('Salvar')
  expect(await screen.findByText('O saldo já é este')).toBeTruthy()
  expect(screen.getByLabelText('Quantidade contada').getAttribute('aria-invalid')).toBe('true')
  expect(chamadas.find((c) => c.metodo === 'POST')?.corpo).toMatchObject({ contado: 2 })
})
test('só devolve saída avulsa que ainda não voltou', async () => {
  const chamadas = abrirProduto({ 'POST /estoque/movimentos/m1/devolucao': toner }, [
    saida,
    { ...saida, id: 'm2', devolvido: true },
    { ...saida, id: 'm3', manutencaoId: 'c1', manutencaoNumero: 7 },
    { ...saida, id: 'm4', tipo: 'entrada', quantidade: 3, impressora: null },
  ])
  expect(await screen.findByText(/chamado 7/)).toBeTruthy()
  expect(screen.getAllByRole('button', { name: 'Devolver' })).toHaveLength(1)
  expect(screen.getByText('+3')).toBeTruthy()
  await clicar('Devolver')
  await waitFor(() => expect(chamadas.some((c) => c.metodo === 'POST')).toBe(true))
})
