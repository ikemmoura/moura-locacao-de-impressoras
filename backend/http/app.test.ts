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
  ModelosEmMemoria,
  OrdensEmMemoria,
  UsuariosEmMemoria,
  usuarioCom,
  VendasEmMemoria,
} from '../aplicacao/dubles'
import { CasosDeUsoCobrancas } from '../aplicacao/cobrancas'
import { CasosDeUsoContas } from '../aplicacao/contas'
import { CasosDeUsoContratos } from '../aplicacao/contratos'
import { CasosDeUsoDespesasFixas } from '../aplicacao/despesas-fixas'
import { CasosDeUsoEstoque } from '../aplicacao/estoque'
import { CasosDeUsoLeituras } from '../aplicacao/leituras'
import { CasosDeUsoModelos } from '../aplicacao/modelos'
import { CasosDeUsoOrdens } from '../aplicacao/ordens'
import { CasosDeUsoPainel } from '../aplicacao/painel'
import { ItensDoEstoque } from '../aplicacao/itens'
import { CasosDeUsoVendas } from '../aplicacao/vendas'
import { CasosDeUsoUsuarios } from '../aplicacao/usuarios'
import { criarApp } from './app'

let clientes: ClientesEmMemoria
let modelos: ModelosEmMemoria
let produtos: EstoqueEmMemoria
let ordens: OrdensEmMemoria
let vendas: VendasEmMemoria
let app: ReturnType<typeof criarApp>
beforeEach(() => {
  clientes = new ClientesEmMemoria()
  const impressoras = new ImpressorasEmMemoria()
  modelos = new ModelosEmMemoria()
  const usuarios = new UsuariosEmMemoria([usuarioCom('admin'), usuarioCom('tecnico')])
  const contratos = new ContratosEmMemoria()
  const leituras = new LeiturasEmMemoria()
  const cobrancas = new CobrancasEmMemoria()
  const contas = new ContasEmMemoria()
  produtos = new EstoqueEmMemoria()
  const hoje = () => '2026-05-15'
  ordens = new OrdensEmMemoria(produtos, cobrancas)
  vendas = new VendasEmMemoria(produtos, cobrancas)
  const itens = new ItensDoEstoque(produtos, idsEmSequencia(), hoje)
  app = criarApp({
    clientes: new CasosDeUsoClientes(clientes, contratos, idsEmSequencia()),
    modelos: new CasosDeUsoModelos(modelos, impressoras, idsEmSequencia()),
    usuarios: new CasosDeUsoUsuarios(usuarios, idsEmSequencia()),
    contratos: new CasosDeUsoContratos(contratos, clientes, impressoras, modelos, leituras, idsEmSequencia()),
    leituras: new CasosDeUsoLeituras(leituras, contratos, idsEmSequencia(), hoje),
    cobrancas: new CasosDeUsoCobrancas(cobrancas, leituras, idsEmSequencia(), hoje),
    contas: new CasosDeUsoContas(contas, idsEmSequencia(), hoje),
    despesasFixas: new CasosDeUsoDespesasFixas(new DespesasFixasEmMemoria(contas), idsEmSequencia(), hoje),
    estoque: new CasosDeUsoEstoque(produtos, idsEmSequencia(), hoje),
    ordens: new CasosDeUsoOrdens(ordens, clientes, itens, idsEmSequencia(), hoje),
    vendas: new CasosDeUsoVendas(vendas, clientes, itens, idsEmSequencia(), hoje),
    painel: new CasosDeUsoPainel(clientes, modelos, cobrancas, contas, produtos, ordens, hoje),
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
})
test('ordens: sem filtro, só as em andamento', async () => {
  for (const q of ['', '?situacao=entregue', '?situacao=nada']) await app.request(`/api/ordens${q}`)
  expect(ordens.filtros.map((f: any) => f.situacao)).toEqual(['andamento', 'entregue', 'andamento'])
})
test('vendas: busca e página', async () => {
  await app.request('/api/vendas?q=sol&pagina=2')
  expect(vendas.filtros).toEqual([{ busca: 'sol', limite: 50, pular: 50 }])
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
  expect((await app.request('/api/cobrancas/mes')).status).toBe(400)
  expect(await (await app.request('/api/cobrancas/mes?competencia=2026-04')).json()).toEqual([])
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

test('estoque: o filtro desconhecido é ignorado e os dados são validados', async () => {
  for (const q of ['', '?situacao=xyz', '?situacao=acabando']) await app.request(`/api/estoque${q}`)
  expect(produtos.filtros).toMatchObject([{ soAcabando: false }, { soAcabando: false }, { soAcabando: true }])
  const mover = async (corpo: object) => (await enviar('/estoque/x/movimentos', JSON.stringify(corpo))).json()
  expect(await mover({ tipo: 'saida', quantidade: 0 })).toEqual({
    erro: 'Informe a quantidade',
    campo: 'quantidade',
  })
  // A correção só se faz editando o produto.
  expect(await mover({ tipo: 'contagem', quantidade: 1 })).toMatchObject({ campo: 'tipo' })
})
