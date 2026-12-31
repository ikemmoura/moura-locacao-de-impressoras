import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { PaginaImpressoras } from './PaginaImpressoras'

const hp = {
  id: 'm1',
  marca: 'HP',
  modelo: 'M402',
  quantidade: 10,
  observacoes: null,
  locadas: 4,
}
const clicar = async (nome: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name: nome }))
const escrever = (rotulo: string, texto: string) => userEvent.type(screen.getByLabelText(rotulo), texto)
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

test('a lista mostra total, locadas e disponíveis de cada modelo', async () => {
  simularApi({ 'GET /modelos': pagina([hp]) })
  renderizar(<PaginaImpressoras />)
  const linha = (await screen.findByText('HP M402')).closest('tr')!
  expect([...linha.querySelectorAll('td')].slice(1).map((c) => c.textContent)).toEqual(['10', '4', '6'])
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
    observacoes: '',
  })
})
test('clicar no modelo abre a edição; dar baixa é diminuir a quantidade', async () => {
  const comNotas = { ...hp, observacoes: 'Baixada: série S1' }
  const chamadas = simularApi({ 'GET /modelos': pagina([comNotas]), 'PUT /modelos/m1': hp })
  renderizar(<PaginaImpressoras />, { papel: 'tecnico' })
  await clicar('HP M402')
  expect(screen.getByLabelText<HTMLTextAreaElement>('Observações').closest('details')!.open).toBe(true)
  await userEvent.clear(screen.getByLabelText('Quantidade'))
  await escrever('Quantidade', '9')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toMatchObject({ quantidade: 9 })
})
