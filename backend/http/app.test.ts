import { beforeEach, expect, test, vi } from 'vitest'
import { CasosDeUsoClientes } from '../aplicacao/clientes'
import {
  ClientesEmMemoria,
  CobrancasEmMemoria,
  ContasEmMemoria,
  ContratosEmMemoria,
  DespesasFixasEmMemoria,
  EstoqueEmMemoria,
  idsEmSequencia,
  ImpressorasEmMemoria,
  LeiturasEmMemoria,
  ManutencoesEmMemoria,
  ModelosEmMemoria,
  UsuariosEmMemoria,
  usuarioCom,
} from '../aplicacao/dubles'
import { CasosDeUsoCobrancas } from '../aplicacao/cobrancas'
import { CasosDeUsoContas } from '../aplicacao/contas'
import { CasosDeUsoContratos } from '../aplicacao/contratos'
import { CasosDeUsoDespesasFixas } from '../aplicacao/despesas-fixas'
import { CasosDeUsoEstoque } from '../aplicacao/estoque'
import { CasosDeUsoImpressoras } from '../aplicacao/impressoras'
import { CasosDeUsoLeituras } from '../aplicacao/leituras'
import { CasosDeUsoManutencoes } from '../aplicacao/manutencoes'
import { CasosDeUsoModelos } from '../aplicacao/modelos'
import { CasosDeUsoPainel } from '../aplicacao/painel'
import { CasosDeUsoUsuarios } from '../aplicacao/usuarios'
import { criarApp } from './app'

let clientes: ClientesEmMemoria
let modelos: ModelosEmMemoria
let impressoras: ImpressorasEmMemoria
let produtos: EstoqueEmMemoria
let manutencoes: ManutencoesEmMemoria
let app: ReturnType<typeof criarApp>
beforeEach(() => {
  clientes = new ClientesEmMemoria()
  impressoras = new ImpressorasEmMemoria()
  modelos = new ModelosEmMemoria(impressoras)
  const usuarios = new UsuariosEmMemoria([usuarioCom('admin'), usuarioCom('tecnico')])
  const contratos = new ContratosEmMemoria()
  const leituras = new LeiturasEmMemoria()
  const cobrancas = new CobrancasEmMemoria()
  const contas = new ContasEmMemoria()
  produtos = new EstoqueEmMemoria()
  manutencoes = new ManutencoesEmMemoria(impressoras, produtos)
  const hoje = () => '2026-05-15'
  const estoque = new CasosDeUsoEstoque(produtos, impressoras, idsEmSequencia(), hoje)
  app = criarApp({
    clientes: new CasosDeUsoClientes(clientes, contratos, idsEmSequencia()),
    modelos: new CasosDeUsoModelos(modelos, impressoras, idsEmSequencia()),
    impressoras: new CasosDeUsoImpressoras(impressoras, modelos, contratos, idsEmSequencia()),
    usuarios: new CasosDeUsoUsuarios(usuarios, idsEmSequencia()),
    contratos: new CasosDeUsoContratos(contratos, clientes, impressoras, modelos, leituras, idsEmSequencia()),
    leituras: new CasosDeUsoLeituras(leituras, contratos, idsEmSequencia(), hoje),
    cobrancas: new CasosDeUsoCobrancas(cobrancas, idsEmSequencia(), hoje),
    contas: new CasosDeUsoContas(contas, idsEmSequencia(), hoje),
    despesasFixas: new CasosDeUsoDespesasFixas(new DespesasFixasEmMemoria(contas), idsEmSequencia(), hoje),
    estoque,
    manutencoes: new CasosDeUsoManutencoes(manutencoes, impressoras, estoque, idsEmSequencia(), hoje),
    painel: new CasosDeUsoPainel(clientes, impressoras, cobrancas, contas, manutencoes, produtos, hoje),
    autenticar: async (r) => r.headers.get('email') ?? 'admin@x.com',
  })
})

const enviar = (rota: string, corpo: string, cabecalhos: Record<string, string> = {}) =>
  app.request(`/api${rota}`, {
    method: 'POST',
    body: corpo,
    headers: { 'Content-Type': 'application/json', ...cabecalhos },
  })
const cliente = JSON.stringify({ tipo: 'PJ', nome: 'Sol' })

test('traduz sucesso e falhas em status HTTP', async () => {
  expect((await enviar('/clientes', cliente)).status).toBe(201)
  expect((await enviar('/clientes', cliente, { email: 'tecnico@x.com' })).status).toBe(403)
  expect((await enviar('/clientes', '{quebrado')).status).toBe(400)
  expect((await enviar('/clientes', cliente, { 'Content-Type': 'text/plain' })).status).toBe(415)
  expect((await app.request('/api/clientes/x')).status).toBe(404)
  expect((await app.request('/api/nada')).status).toBe(404)
})
test('erro de validação indica o campo', async () => {
  const resposta = await enviar(
    '/clientes',
    JSON.stringify({ tipo: 'PJ', nome: 'A', contatos: [{ nome: '' }] }),
  )
  expect(await resposta.json()).toEqual({ erro: 'Informe o nome do contato', campo: 'contatos.0.nome' })
})
test('interpreta os filtros da listagem', async () => {
  for (const q of [
    '',
    '?situacao=inativos',
    '?situacao=todos',
    '?situacao=toString',
    '?pagina=-3',
    '?pagina=2',
  ])
    await app.request(`/api/clientes${q}`)
  expect(clientes.filtros).toMatchObject([
    { ativo: true, pular: 0 },
    { ativo: false },
    { ativo: undefined },
    { ativo: true },
    { pular: 0 },
    { pular: 50 },
  ])
  await app.request('/api/modelos/m1/impressoras?livre=1')
  await app.request('/api/modelos/m1/impressoras')
  expect(impressoras.filtros).toMatchObject([
    { modeloId: 'm1', livre: true },
    { modeloId: 'm1', livre: false },
  ])
})
test('falha inesperada não vaza detalhes', async () => {
  const registro = vi.spyOn(console, 'error').mockImplementation(() => {})
  clientes.contarAtivos = async () => {
    throw new Error('segredo do banco')
  }
  const resposta = await app.request('/api/painel')
  expect([resposta.status, await resposta.json()]).toEqual([500, { erro: 'Erro interno. Tente novamente.' }])
  expect(registro).toHaveBeenCalled()
  registro.mockRestore()
})
test('respostas não ficam em cache', async () => {
  expect((await app.request('/api/eu')).headers.get('Cache-Control')).toBe('no-store')
})

test('competência ausente ou inválida é recusada', async () => {
  expect((await app.request('/api/leituras')).status).toBe(400)
  expect((await app.request('/api/leituras?competencia=2026-13')).status).toBe(400)
  expect((await app.request('/api/leituras?competencia=2026-04')).status).toBe(200)
  expect((await app.request('/api/cobrancas?competencia=abril')).status).toBe(400)
  expect((await app.request('/api/cobrancas')).status).toBe(200)
})

test('despesas: situação desconhecida vira "pendentes" e os dados são validados', async () => {
  expect((await app.request('/api/contas?situacao=xyz')).status).toBe(200)
  expect((await app.request('/api/contas/avisos')).status).toBe(200)
  const enviar = (corpo: object) =>
    app.request('/api/despesas-fixas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    })
  const luz = {
    descricao: 'Luz',
    categoria: 'energia',
    valorCentavos: 1,
    diaVencimento: 10,
    inicio: '2026-05',
  }
  expect((await enviar(luz)).status).toBe(201)
  for (const [parte, campo] of [
    [{ diaVencimento: 32 }, 'diaVencimento'],
    [{ fim: '2026-04' }, 'fim'],
    [{ valorCentavos: 0 }, 'valorCentavos'],
    [{ categoria: 'festa' }, 'categoria'],
  ] as const)
    expect(await (await enviar({ ...luz, ...parte })).json()).toMatchObject({ campo })
})

test('estoque e chamados: filtros desconhecidos caem no padrão e os dados são validados', async () => {
  for (const q of ['', '?situacao=xyz', '?situacao=acabando&categoria=peca', '?categoria=xyz'])
    await app.request(`/api/estoque${q}`)
  expect(produtos.filtros).toMatchObject([
    { situacao: 'ativos' },
    { situacao: 'ativos' },
    { situacao: 'acabando', categoria: 'peca' },
    { categoria: undefined },
  ])
  for (const q of ['', '?situacao=todas', '?situacao=concluida']) await app.request(`/api/manutencoes${q}`)
  expect(manutencoes.filtros).toMatchObject([
    { status: 'aberta' },
    { status: undefined },
    { status: 'concluida' },
  ])
  const compra = { quantidade: 0, custoCentavos: 1, data: '2026-05-01' }
  const resposta = await enviar('/estoque/x/compras', JSON.stringify(compra))
  expect(await resposta.json()).toEqual({ erro: 'Informe a quantidade', campo: 'quantidade' })
  const chamado = await enviar('/manutencoes', JSON.stringify({ problema: 'x', abertaEm: '2026-05-01' }))
  expect(await chamado.json()).toMatchObject({ campo: 'impressoraId' })
})
