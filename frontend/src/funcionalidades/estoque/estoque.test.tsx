import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaEstoque } from './PaginaEstoque'

const toner = { id: 't1', nome: 'Toner 26A', avisarEm: 2, saldo: 2, precoCentavos: 8990 }
const papel = { id: 't2', nome: 'Papel A4', avisarEm: 0, saldo: 0, precoCentavos: null }

const clicar = async (nome: string) => userEvent.click(await screen.findByRole('button', { name: nome }))
const digitar = async (rotulo: string, texto: string) => {
  await userEvent.clear(screen.getByLabelText(rotulo))
  await userEvent.type(screen.getByLabelText(rotulo), texto)
}
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
const linhaDe = async (nome: string) => within((await screen.findByText(nome)).closest('li')!)

function abrirEstoque(rotas = {}, itens: object[] = [toner]) {
  const chamadas = simularApi({
    'GET /estoque': pagina(itens),
    'GET /estoque/t1/movimentos': [{ id: 'm1', tipo: 'saida', quantidade: -1, data: '2026-05-10' }],
    ...rotas,
  })
  renderizar(<PaginaEstoque />)
  return Object.assign(() => chamadas.find((c) => c.metodo !== 'GET'), { chamadas })
}

test('cada linha mostra a quantidade e o que está acabando; zerado não tem saída', async () => {
  abrirEstoque({}, [toner, papel])
  const [doToner, doPapel] = [await linhaDe('Toner 26A'), await linhaDe('Papel A4')]
  expect(doToner.getByText('Acabando')).toBeTruthy()
  expect(doToner.getByText(/89,90/)).toBeTruthy()
  expect(doPapel.queryByText('Acabando')).toBeNull()
  expect(doPapel.getByRole('button', { name: 'Saiu' })).toHaveProperty('disabled', true)
})
test('saída já vem com uma unidade', async () => {
  const gravacao = abrirEstoque({ 'POST /estoque/t1/movimentos': toner })
  await clicar('Saiu')
  await clicar('Salvar')
  await janelaFechou()
  expect(gravacao()!.corpo).toEqual({ tipo: 'saida', quantidade: 1 })
})
test('entrada pede a quantidade e mostra a recusa da API', async () => {
  const recusa = { status: 400, corpo: { erro: 'Quantidade: valor alto demais', campo: 'quantidade' } }
  const gravacao = abrirEstoque({ 'POST /estoque/t1/movimentos': recusa })
  await clicar('Entrou')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toMatch('Informe a quantidade')
  await digitar('Quantas entraram?', '10')
  await clicar('Salvar')
  expect(await screen.findByText('Quantidade: valor alto demais')).toBeTruthy()
  expect(gravacao()!.corpo).toEqual({ tipo: 'entrada', quantidade: 10 })
})
test('cadastra com o nome e a quantidade; o aviso é opcional', async () => {
  const gravacao = abrirEstoque({ 'POST /estoque': toner }, [])
  await clicar('Novo produto')
  await digitar('Nome', 'Toner 26A')
  await digitar('Quantidade', 'dois')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toMatch('só números')
  await digitar('Quantidade', '2')
  await digitar('Preço de venda (R$)', 'x')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toMatch('Preço inválido')
  await digitar('Preço de venda (R$)', '89,90')
  await clicar('Salvar')
  await janelaFechou()
  expect(gravacao()!.corpo).toEqual({ nome: 'Toner 26A', saldo: 2, avisarEm: 0, precoCentavos: 8990 })
})
test('editar mostra os movimentos e só envia a quantidade se ela mudou', async () => {
  const semMudar = abrirEstoque({ 'PUT /estoque/t1': toner })
  await clicar('Editar')
  expect(await screen.findByText('em 10/05/2026')).toBeTruthy()
  await digitar('Nome', 'Toner CF226A')
  await userEvent.clear(screen.getByLabelText('Preço de venda (R$)'))
  await clicar('Salvar')
  await janelaFechou()
  expect(semMudar()!.corpo).toEqual({ nome: 'Toner CF226A', avisarEm: 2, precoCentavos: null })
})
test('editar corrige a quantidade', async () => {
  const gravacao = abrirEstoque({ 'PUT /estoque/t1': toner })
  await clicar('Editar')
  await digitar('Quantidade', '7')
  await clicar('Salvar')
  await janelaFechou()
  expect(gravacao()!.corpo).toMatchObject({ saldo: 7 })
})
test('excluir pede confirmação', async () => {
  const gravacao = abrirEstoque({ 'POST /estoque/t1/exclusao': toner })
  await clicar('Editar')
  await clicar('Excluir produto')
  expect(gravacao()).toBeUndefined()
  await clicar('Sim, excluir')
  await janelaFechou()
  const rotas = gravacao.chamadas.map((c) => c.rota)
  expect(rotas).toContain('/estoque/t1/exclusao')
  // Não busca de novo os movimentos do produto que acabou de apagar.
  expect(rotas.filter((r) => r === '/estoque/t1/movimentos')).toHaveLength(1)
})
