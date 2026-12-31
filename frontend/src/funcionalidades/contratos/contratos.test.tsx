import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { condicoesParaTexto, lerCondicoes } from './condicoes'
import { PaginaContrato } from './PaginaContrato'
import { PaginaContratos } from './PaginaContratos'
import { mesesParaComecar, mesSugerido } from './primeiraCobranca'

const paginas = {
  franquiaPb: 3000,
  franquiaCor: 0,
  precoPb: 850,
  precoCor: 5000,
}
const base = {
  id: 'c1',
  numero: 7,
  clienteId: 'sol',
  clienteNome: 'Escola Sol',
  modalidade: 'fixo',
  inicio: hojeNoBrasil(),
  vigenciaAte: null,
  primeiraCompetencia: '2026-01',
  diaVencimento: 10,
  observacoes: null,
  ultimoReajuste: null,
  encerradoEm: null,
}
const instalada = {
  id: 'i1',
  contratoId: 'c1',
  impressoraId: 'p1',
  enderecoId: null,
  setor: null,
  paginas: null,
  valorMensalCentavos: 30_000,
  instaladaEm: '2026-01-10',
  contadorInicial: { pb: 0, cor: 0 },
  retiradaEm: null,
  contadorFinal: null,
  impressora: 'HP M428',
  numeroSerie: 'S1',
  local: 'Matriz',
}
const sol = { id: 'sol', nome: 'Escola Sol', enderecos: [{ id: 'matriz', descricao: 'Matriz' }] }
const epson = {
  id: 'm2',
  marca: 'Epson',
  modelo: 'L15150',
  colorida: true,
  quantidade: 5,
  contagem: { disponivel: 1, locada: 2, manutencao: 0, baixada: 0 },
}
const rotasDeModelo = {
  'GET /modelos': pagina([epson]),
  'GET /modelos/m2/impressoras': pagina([{ id: 'p2', numeroSerie: 'S2' }]),
}

const abrirContrato = (contrato: object, rotas = {}) => {
  const chamadas = simularApi({ 'GET /contratos/c1': contrato, 'GET /clientes/sol': sol, ...rotas })
  renderizar(
    <Routes>
      <Route path="/contratos/:id" element={<PaginaContrato />} />
    </Routes>,
    { rota: '/contratos/c1' },
  )
  return chamadas
}
const clicar = async (nome: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name: nome }))
const janelaFechou = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

test('condições da impressora: ida e volta entre texto e valores', () => {
  const texto = condicoesParaTexto({ valorMensalCentavos: 30_000, paginas })
  expect(texto).toMatchObject({ valor: '300,00', precoPb: '0,085', precoCor: '0,5' })
  expect(lerCondicoes(texto, 'paginas')).toEqual({ valorMensalCentavos: 30_000, paginas })
  expect(lerCondicoes(texto, 'fixo')).toEqual({ valorMensalCentavos: 30_000, paginas: null })
  expect(() => lerCondicoes({ ...texto, precoPb: 'x' }, 'paginas')).toThrow('Preço da página P&B')
  expect(() => lerCondicoes({ ...texto, valor: '' }, 'fixo')).toThrow('Valor inválido')
})
test('contrato antigo começa a ser cobrado no mês atual, e o novo no mês do início', () => {
  expect(mesSugerido('2020-03-10', '2026-05-15')).toBe('2026-05')
  expect(mesSugerido('2026-05-10', '2026-05-15')).toBe('2026-05')
  expect(mesSugerido('2026-06-01', '2026-05-15')).toBe('2026-06')
  expect(mesesParaComecar('2020-03-10', '2026-05-15').map(([m]) => m)).toEqual([
    '2020-03',
    '2026-04',
    '2026-05',
    '2026-06',
  ])
  expect(mesesParaComecar('2026-05-10', '2026-05-15').map(([m]) => m)).toEqual(['2026-05', '2026-06'])
})
test('cria contrato por páginas', async () => {
  const chamadas = simularApi({
    'GET /contratos': pagina([]),
    'GET /clientes': pagina([sol]),
    'POST /contratos': base,
  })
  renderizar(<PaginaContratos />)
  await clicar('Novo contrato')
  await clicar('Escola Sol')
  await userEvent.selectOptions(screen.getByLabelText('Tipo de contrato'), 'paginas')
  expect(screen.getByText(/O valor mínimo e a franquia de cada impressora/)).toBeTruthy()
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    clienteId: 'sol',
    modalidade: 'paginas',
    diaVencimento: 10,
  })
})
test('por páginas: cada impressora recebe as suas condições, sem copiar as de outra', async () => {
  const chamadas = abrirContrato(
    { ...base, modalidade: 'paginas', instalacoes: [{ ...instalada, paginas }] },
    { ...rotasDeModelo, 'POST /contratos/c1/instalacoes': base },
  )
  expect(await screen.findByText(/^3.000 P&B incluídas, depois R\$/)).toBeTruthy()
  await clicar('Instalar impressora')
  await clicar(/Epson L15150/)
  await clicar('Instalar')
  expect((await screen.findByRole('alert')).textContent).toContain('Valor inválido')
  await userEvent.type(screen.getByLabelText('Valor mínimo mensal (R$)'), '180')
  await clicar('Instalar')
  expect((await screen.findByRole('alert')).textContent).toContain('páginas P&B estão incluídas')
  await userEvent.type(screen.getByLabelText('Páginas P&B incluídas'), '1.500')
  await userEvent.type(screen.getByLabelText('Página P&B excedente (R$)'), '0,07')
  await clicar('Instalar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    valorMensalCentavos: 18_000,
    paginas: { franquiaPb: 1500, franquiaCor: 0, precoPb: 700, precoCor: 0 },
  })
})
test('sem cliente escolhido, avisa antes de enviar', async () => {
  const chamadas = simularApi({ 'GET /contratos': pagina([]), 'GET /clientes': pagina([sol]) })
  renderizar(<PaginaContratos />)
  await clicar('Novo contrato')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toBe('Escolha o cliente')
  expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false)
})
test('instala escolhendo o modelo e digitando o número de série', async () => {
  const chamadas = abrirContrato(
    { ...base, instalacoes: [] },
    { ...rotasDeModelo, 'POST /contratos/c1/instalacoes': base },
  )
  await clicar('Instalar impressora')
  await clicar('Epson L15150, 3 disponíveis')
  await waitFor(() => expect(document.querySelector('option[value="S2"]')).toBeTruthy())
  await userEvent.type(screen.getByLabelText('Número de série'), 'S9')
  await userEvent.type(screen.getByLabelText('Contador inicial P&B'), '900')
  await userEvent.selectOptions(screen.getByLabelText('Local'), 'matriz')
  await userEvent.type(screen.getByLabelText('Setor'), 'Educação')
  await userEvent.type(screen.getByLabelText('Valor mensal (R$)'), '250,00')
  await clicar('Instalar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    modeloId: 'm2',
    numeroSerie: 'S9',
    enderecoId: 'matriz',
    setor: 'Educação',
    valorMensalCentavos: 25_000,
    contadorInicial: { pb: 900, cor: 0 },
  })
  expect(chamadas.some((c) => c.rota === '/modelos/m2/impressoras?livre=1')).toBe(true)
})
test('retira exigindo o contador final', async () => {
  const chamadas = abrirContrato(
    { ...base, instalacoes: [instalada] },
    { 'POST /contratos/c1/instalacoes/i1/retirada': base },
  )
  await clicar('Retirar')
  await clicar('Retirar')
  expect((await screen.findByRole('alert')).textContent).toBe('Informe o contador final')
  await userEvent.type(screen.getByLabelText('Contador final P&B'), '1.200')
  await clicar('Retirar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    destino: 'disponivel',
    contadorFinal: { pb: 1200, cor: 0 },
  })
})
test('muda o valor mensal e o setor de uma impressora', async () => {
  const chamadas = abrirContrato(
    { ...base, instalacoes: [instalada] },
    { 'PUT /contratos/c1/instalacoes/i1': base },
  )
  await clicar('Alterar')
  await userEvent.type(screen.getByLabelText('Setor'), 'Saúde')
  const valor = screen.getByLabelText('Valor mensal (R$)')
  await userEvent.clear(valor)
  await userEvent.type(valor, '320,50')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toEqual({
    enderecoId: null,
    setor: 'Saúde',
    valorMensalCentavos: 32_050,
    paginas: null,
  })
})
test('reajuste só aparece depois de um ano, e envia o percentual', async () => {
  const chamadas = abrirContrato(
    { ...base, inicio: '2020-01-01', instalacoes: [] },
    { 'POST /contratos/c1/reajuste': base },
  )
  await clicar('Reajustar')
  await userEvent.type(screen.getByLabelText('Percentual (%)'), '4,62')
  await clicar('Reajustar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({ percentual: 462 })
})
test('encerrar só com todas as impressoras retiradas; encerrado não tem ações', async () => {
  abrirContrato({ ...base, instalacoes: [instalada] })
  await screen.findByRole('button', { name: 'Instalar impressora' })
  expect(screen.queryByRole('button', { name: 'Encerrar' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Reajustar' })).toBeNull()
})
test('contrato encerrado é só leitura', async () => {
  const retirada = { ...instalada, retiradaEm: '2026-05-10', contadorFinal: { pb: 1200, cor: 0 } }
  abrirContrato({ ...base, encerradoEm: '2026-06-01', instalacoes: [retirada] })
  expect(await screen.findByText('Encerrado em')).toBeTruthy()
  expect(screen.getByText(/contador final: 1.200 P&B/)).toBeTruthy()
  expect(screen.queryByRole('button')).toBeNull()
})
test('separa as impressoras por setor, com o total de cada um, e sugere os setores usados', async () => {
  const em = (id: string, setor: string | null) => ({ ...instalada, id, setor })
  abrirContrato({
    ...base,
    instalacoes: [em('i1', 'Segurança'), em('i2', null), em('i3', 'Educação'), em('i4', 'educacao')],
  })
  const titulos = await screen.findAllByRole('heading', { level: 3 })
  expect(titulos.map((t) => t.textContent)).toEqual(['Educação', 'Segurança', 'Sem setor'])
  expect(titulos[0]!.nextSibling!.textContent).toMatch(/^2 impressoras, R\$.600,00$/)
  await clicar('Instalar impressora')
  const sugestoes = document.querySelectorAll('datalist option')
  expect([...sugestoes].map((o) => o.getAttribute('value'))).toEqual(['Educação', 'Segurança'])
})
test('contrato sem setores mostra a lista simples', async () => {
  abrirContrato({ ...base, instalacoes: [instalada] })
  expect(await screen.findByText('HP M428')).toBeTruthy()
  expect(screen.queryByText('Sem setor')).toBeNull()
})
