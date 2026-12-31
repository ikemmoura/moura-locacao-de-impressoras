import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { expect, test } from 'vitest'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { pagina, renderizar, simularApi } from '../../compartilhado/testes'
import { CONDICOES_EM_BRANCO, condicoesParaTexto, lerCondicoes } from './condicoes'
import { PaginaContrato } from './PaginaContrato'
import { PaginaContratos } from './PaginaContratos'
import { mesesParaComecar, mesSugerido } from './primeiraCobranca'

const paginas = { franquia: 3000, preco: 850 }
const base = {
  id: 'c1',
  numero: 7,
  clienteId: 'sol',
  clienteNome: 'Escola Sol',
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
  setor: null,
  paginas: null,
  valorMensalCentavos: 30_000,
  instaladaEm: '2026-01-10',
  contadorInicial: 0,
  retiradaEm: null,
  contadorFinal: null,
  impressora: 'HP M428',
  numeroSerie: 'S1',
}
const sol = { id: 'sol', nome: 'Escola Sol' }
const epson = {
  id: 'm2',
  marca: 'Epson',
  modelo: 'L15150',
  quantidade: 5,
  contagem: { disponivel: 1, locada: 2, baixada: 0 },
}
const rotasDeModelo = {
  'GET /modelos': pagina([epson]),
  'GET /modelos/m2/impressoras': pagina([{ id: 'p2', numeroSerie: 'S2' }]),
}

const abrirContrato = (contrato: object, rotas = {}) => {
  const chamadas = simularApi({ 'GET /contratos/c1': contrato, ...rotas })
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
  expect(texto).toEqual({ tipo: 'paginas', valor: '300,00', franquia: '3000', preco: '0,085' })
  expect(lerCondicoes(texto)).toEqual({ valorMensalCentavos: 30_000, paginas })
  expect(lerCondicoes({ ...texto, tipo: 'fixo' })).toEqual({ valorMensalCentavos: 30_000, paginas: null })
  expect(() => lerCondicoes({ ...texto, preco: 'x' })).toThrow('Preço da página')
  expect(() => lerCondicoes(CONDICOES_EM_BRANCO)).toThrow('Valor inválido')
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
const escolher = async (rotulo: string, opcao: string | RegExp) => {
  await userEvent.click(screen.getByLabelText(rotulo))
  await clicar(opcao)
}
const digitar = (rotulo: string, texto: string, indice = 0) =>
  userEvent.type(screen.getAllByLabelText(rotulo)[indice]!, texto)

async function abrirNovo(rotas = {}) {
  const chamadas = simularApi({
    'GET /contratos': pagina([]),
    'GET /clientes': pagina([sol]),
    ...rotasDeModelo,
    ...rotas,
  })
  renderizar(<PaginaContratos />)
  await clicar('Novo contrato')
  return chamadas
}

test('cria o contrato de uma vez, com cliente, vencimento e impressoras', async () => {
  const chamadas = await abrirNovo({ 'POST /contratos': base })
  await escolher('Cliente', 'Escola Sol')
  await escolher('Modelo', /Epson L15150/)
  await digitar('Número de série', 'S1')
  await digitar('Setor', 'Educação')
  await digitar('Valor mensal (R$)', '300')
  // A segunda já vem com o mesmo modelo, mas sem o valor.
  await clicar('Adicionar impressora')
  await digitar('Número de série', 'S2', 1)
  await userEvent.selectOptions(screen.getAllByLabelText('Cobrança')[1]!, 'paginas')
  await digitar('Valor mínimo mensal (R$)', '180')
  await digitar('Páginas incluídas', '1500')
  await digitar('Página excedente (R$)', '0,07')
  await digitar('Contador inicial', '900')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    clienteId: 'sol',
    diaVencimento: 10,
    inicio: hojeNoBrasil(),
    impressoras: [
      {
        modeloId: 'm2',
        numeroSerie: 'S1',
        setor: 'Educação',
        valorMensalCentavos: 30_000,
        paginas: null,
        contadorInicial: 0,
      },
      {
        modeloId: 'm2',
        numeroSerie: 'S2',
        valorMensalCentavos: 18_000,
        paginas: { franquia: 1500, preco: 700 },
        contadorInicial: 900,
      },
    ],
  })
})
test('o erro diz de qual impressora é, e destaca só o campo dela', async () => {
  const recusa = { erro: 'Número de série repetido', campo: 'impressoras.1.numeroSerie' }
  await abrirNovo({ 'POST /contratos': { status: 409, corpo: recusa } })
  await escolher('Cliente', 'Escola Sol')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toBe('Impressora 1: Escolha o modelo')
  await escolher('Modelo', /Epson L15150/)
  await digitar('Valor mensal (R$)', '300')
  await clicar('Adicionar impressora')
  await digitar('Valor mensal (R$)', '300', 1)
  await clicar('Salvar')
  expect(await screen.findByText('Impressora 2: Número de série repetido')).toBeTruthy()
  const invalidos = screen.getAllByLabelText('Número de série').map((c) => c.getAttribute('aria-invalid'))
  expect(invalidos).toEqual([null, 'true'])
})
test('erro em um campo de "Mais opções" abre a seção; dá para criar sem impressoras', async () => {
  const recusa = { erro: 'O fim da vigência deve ser depois do início', campo: 'vigenciaAte' }
  const chamadas = await abrirNovo({ 'POST /contratos': { status: 400, corpo: recusa } })
  const secao = screen.getByText('Mais opções').closest('details')!
  expect(secao.open).toBe(false)
  await escolher('Cliente', 'Escola Sol')
  await clicar('Remover impressora 1')
  await clicar('Salvar')
  await waitFor(() => expect(secao.open).toBe(true))
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({ impressoras: [] })
})
test('edita o vencimento do contrato', async () => {
  const chamadas = abrirContrato({ ...base, instalacoes: [] }, { 'PUT /contratos/c1': base })
  await clicar('Editar')
  await userEvent.clear(screen.getByLabelText('Dia do vencimento'))
  await digitar('Dia do vencimento', '15')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toEqual({
    diaVencimento: 15,
    vigenciaAte: '',
    observacoes: '',
  })
})
test('num contrato com impressora fixa, instala outra por páginas', async () => {
  const chamadas = abrirContrato(
    { ...base, instalacoes: [instalada, { ...instalada, id: 'i2', paginas }] },
    { ...rotasDeModelo, 'POST /contratos/c1/instalacoes': base },
  )
  expect(await screen.findByText(/^3.000 páginas incluídas, depois R\$/)).toBeTruthy()
  await clicar('Instalar impressora')
  await escolher('Modelo', /Epson L15150/)
  await userEvent.selectOptions(screen.getByLabelText('Cobrança'), 'paginas')
  await clicar('Instalar')
  expect((await screen.findByRole('alert')).textContent).toContain('Valor inválido')
  await userEvent.type(screen.getByLabelText('Valor mínimo mensal (R$)'), '180')
  await clicar('Instalar')
  expect((await screen.findByRole('alert')).textContent).toContain('páginas estão incluídas')
  await userEvent.type(screen.getByLabelText('Páginas incluídas'), '1.500')
  await userEvent.type(screen.getByLabelText('Página excedente (R$)'), '0,07')
  await clicar('Instalar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    valorMensalCentavos: 18_000,
    paginas: { franquia: 1500, preco: 700 },
  })
})
test('sem cliente escolhido, avisa antes de enviar', async () => {
  const chamadas = await abrirNovo()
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
  await escolher('Modelo', 'Epson L15150, 3 disponíveis')
  expect(screen.queryByLabelText('Contador inicial')).toBeNull()
  await waitFor(() => expect(document.querySelector('option[value="S2"]')).toBeTruthy())
  await userEvent.type(screen.getByLabelText('Número de série'), 'S9')
  await userEvent.type(screen.getByLabelText('Setor'), 'Educação')
  await userEvent.type(screen.getByLabelText('Valor mensal (R$)'), '250,00')
  await clicar('Instalar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({
    modeloId: 'm2',
    numeroSerie: 'S9',
    setor: 'Educação',
    valorMensalCentavos: 25_000,
    contadorInicial: 0,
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
  await userEvent.type(screen.getByLabelText('Contador final'), '1.200')
  await clicar('Retirar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'POST')!.corpo).toMatchObject({ contadorFinal: 1200 })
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
    setor: 'Saúde',
    valorMensalCentavos: 32_050,
    paginas: null,
    contadorAtual: null,
  })
})
test('passa de valor fixo para páginas informando o contador atual', async () => {
  const chamadas = abrirContrato(
    { ...base, instalacoes: [instalada] },
    { 'PUT /contratos/c1/instalacoes/i1': base },
  )
  await clicar('Alterar')
  await userEvent.selectOptions(screen.getByLabelText('Cobrança'), 'paginas')
  await userEvent.type(screen.getByLabelText('Páginas incluídas'), '1000')
  await userEvent.type(screen.getByLabelText('Página excedente (R$)'), '0,08')
  await clicar('Salvar')
  expect((await screen.findByRole('alert')).textContent).toBe('Informe o contador atual')
  await userEvent.type(screen.getByLabelText('Contador atual'), '12.500')
  await clicar('Salvar')
  await janelaFechou()
  expect(chamadas.find((c) => c.metodo === 'PUT')!.corpo).toMatchObject({
    paginas: { franquia: 1000, preco: 800 },
    contadorAtual: 12_500,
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
  const retirada = { ...instalada, retiradaEm: '2026-05-10', contadorFinal: 1200 }
  abrirContrato({ ...base, encerradoEm: '2026-06-01', instalacoes: [retirada] })
  expect(await screen.findByText('Encerrado em')).toBeTruthy()
  expect(screen.getByText(/contador final: 1.200 páginas/)).toBeTruthy()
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
