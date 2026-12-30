import { beforeEach, expect, test, vi } from 'vitest'
import { CasosDeUsoClientes } from '../aplicacao/clientes'
import {
  ClientesEmMemoria,
  idsEmSequencia,
  ImpressorasEmMemoria,
  UsuariosEmMemoria,
  usuarioCom,
} from '../aplicacao/dubles'
import { CasosDeUsoImpressoras } from '../aplicacao/impressoras'
import { CasosDeUsoPainel } from '../aplicacao/painel'
import { CasosDeUsoUsuarios } from '../aplicacao/usuarios'
import { criarApp } from './app'

let clientes: ClientesEmMemoria
let impressoras: ImpressorasEmMemoria
let app: ReturnType<typeof criarApp>
beforeEach(() => {
  clientes = new ClientesEmMemoria()
  impressoras = new ImpressorasEmMemoria()
  const usuarios = new UsuariosEmMemoria([usuarioCom('admin'), usuarioCom('tecnico')])
  app = criarApp({
    clientes: new CasosDeUsoClientes(clientes, idsEmSequencia()),
    impressoras: new CasosDeUsoImpressoras(impressoras, idsEmSequencia()),
    usuarios: new CasosDeUsoUsuarios(usuarios, idsEmSequencia()),
    painel: new CasosDeUsoPainel(clientes, impressoras),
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
  await app.request('/api/impressoras?status=locada')
  await app.request('/api/impressoras?status=inventado')
  expect(impressoras.filtros).toMatchObject([{ status: 'locada' }, { status: undefined }])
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
