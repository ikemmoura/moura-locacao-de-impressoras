import { readdirSync, readFileSync } from 'node:fs'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { montarSistema } from '../../backend/index'

const DOMINIO = 'teste.cloudflareaccess.com'
let proxy: Awaited<ReturnType<typeof getPlatformProxy>>
let db: any
let chave: CryptoKey

beforeAll(async () => {
  proxy = await getPlatformProxy({ persist: false })
  db = proxy.env.DB
  for (const f of readdirSync('backend/infra/d1/migracoes')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    for (const s of readFileSync(`backend/infra/d1/migracoes/${f}`, 'utf8').split('--> statement-breakpoint'))
      await db.prepare(s).run()
  const par = await generateKeyPair('RS256')
  chave = par.privateKey
  const jwk = { ...(await exportJWK(par.publicKey)), kid: 'k1', alg: 'RS256' }
  vi.stubGlobal('fetch', async () => Response.json({ keys: [jwk] }))
})
afterAll(() => proxy?.dispose())
beforeEach(async () => {
  for (const t of [
    'log_auditoria',
    'cliente_contatos',
    'cliente_enderecos',
    'clientes',
    'impressoras',
    'usuarios',
  ])
    await db.prepare(`DELETE FROM ${t}`).run()
})

const token = (email: string, aud = 'aud', exp = '5m') =>
  new SignJWT({ email })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(`https://${DOMINIO}`)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(chave)

async function chamar(
  metodo: string,
  rota: string,
  corpo?: unknown,
  opc: { email?: string; jwt?: string; env?: object; tipo?: string } = {},
) {
  const jwt = opc.jwt ?? (await token(opc.email ?? 'chefe@x.com'))
  const r = await montarSistema({
    DB: db,
    ACCESS_TEAM_DOMAIN: DOMINIO,
    ACCESS_AUD: 'aud',
    ADMIN_EMAIL: 'Chefe@x.com',
    ...opc.env,
  }).request(`https://sistema.x.com/api${rota}`, {
    method: metodo,
    headers: {
      ...(jwt && { 'Cf-Access-Jwt-Assertion': jwt }),
      'Content-Type': opc.tipo ?? 'application/json',
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  })
  return { status: r.status, corpo: (await r.json()) as any }
}
const cliente = (x = {}) => ({ tipo: 'PJ', nome: 'Padaria São José', documento: '11.222.333/0001-81', ...x })
const impressora = (x = {}) => ({ numeroSerie: 'abc1', marca: 'Brother', modelo: 'L5652', ...x })

test('autenticação falha fechada', async () => {
  expect((await chamar('GET', '/eu', undefined, { jwt: '' })).status).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { jwt: 'lixo' })).status).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { jwt: await token('chefe@x.com', 'outro') })).status).toBe(
    401,
  )
  expect(
    (await chamar('GET', '/eu', undefined, { jwt: await token('chefe@x.com', 'aud', '-1m') })).status,
  ).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { env: { ACCESS_AUD: '' } })).status).toBe(503)
  // O login de desenvolvimento não vale fora de localhost.
  expect(
    (await chamar('GET', '/eu', undefined, { jwt: '', env: { DEV_USER_EMAIL: 'chefe@x.com' } })).status,
  ).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { email: 'estranho@x.com' })).status).toBe(403)
})

test('administrador inicial só é criado com o sistema vazio', async () => {
  expect((await chamar('GET', '/eu')).corpo).toMatchObject({ email: 'chefe@x.com', papel: 'admin' })
  expect(
    (await chamar('GET', '/eu', undefined, { email: 'b@x.com', env: { ADMIN_EMAIL: 'b@x.com' } })).status,
  ).toBe(403)
})

test('perfis e proteção do próprio administrador', async () => {
  const eu = (await chamar('GET', '/eu')).corpo
  const tec = { email: 'Tec@x.com', nome: 'Téo', papel: 'tecnico' }
  const criado = await chamar('POST', '/usuarios', tec)
  expect(criado.status).toBe(201)
  expect((await chamar('POST', '/usuarios', tec)).status).toBe(409)
  const email = 'tec@x.com'
  expect((await chamar('GET', '/clientes', undefined, { email })).status).toBe(200)
  expect((await chamar('POST', '/clientes', cliente(), { email })).status).toBe(403)
  expect((await chamar('POST', '/clientes/importacao', { linhas: [cliente()] }, { email })).status).toBe(403)
  expect((await chamar('GET', '/usuarios', undefined, { email })).status).toBe(403)
  expect((await chamar('POST', '/impressoras', impressora(), { email })).status).toBe(201)
  expect((await chamar('PUT', `/usuarios/${eu.id}`, { ...eu, papel: 'tecnico' })).status).toBe(400)
  await chamar('PUT', `/usuarios/${criado.corpo.id}`, { ...tec, ativo: false })
  expect((await chamar('GET', '/eu', undefined, { email })).status).toBe(403)
})

test('clientes: ciclo completo com contatos e endereços', async () => {
  const a = await chamar(
    'POST',
    '/clientes',
    cliente({
      telefone: '(51) 99999-1234',
      contatos: [{ nome: 'Ana' }, { nome: 'Beto' }],
      enderecos: [{ descricao: 'Matriz', logradouro: 'Rua A', uf: 'rs' }],
    }),
  )
  expect(a.status).toBe(201)
  expect(a.corpo).toMatchObject({ documento: '11222333000181', ativo: true, enderecos: [{ uf: 'RS' }] })
  const [ana] = a.corpo.contatos

  const b = await chamar('PUT', `/clientes/${a.corpo.id}`, {
    ...a.corpo,
    contatos: [{ ...ana, nome: 'Ana Maria' }, { nome: 'Caio' }],
  })
  expect(b.corpo.contatos.map((x: any) => x.nome)).toEqual(['Ana Maria', 'Caio'])
  expect(b.corpo.contatos[0].id).toBe(ana.id)
  expect(b.corpo.enderecos[0].id).toBe(a.corpo.enderecos[0].id)

  // Outro cliente não consegue tomar nem alterar o contato da Ana.
  const c = await chamar('POST', '/clientes', { tipo: 'PF', nome: 'Outro' })
  await chamar('PUT', `/clientes/${c.corpo.id}`, { ...c.corpo, contatos: [{ id: ana.id, nome: 'Invasor' }] })
  expect((await chamar('GET', `/clientes/${a.corpo.id}`)).corpo.contatos[0].nome).toBe('Ana Maria')

  expect((await chamar('POST', '/clientes', cliente())).corpo).toMatchObject({ campo: 'documento' })
  expect((await chamar('POST', '/clientes', cliente({ documento: '123' }))).status).toBe(400)
  expect((await chamar('PUT', '/clientes/nao-existe', cliente())).status).toBe(404)

  for (const q of ['sao jose', 'JOSÉ padaria', '11.222.333/0001', '(51) 99999'])
    expect((await chamar('GET', `/clientes?q=${encodeURIComponent(q)}`)).corpo.total, q).toBe(1)
  expect((await chamar('GET', '/clientes?q=%25')).corpo.total).toBe(0)

  await chamar('PUT', `/clientes/${a.corpo.id}`, { ...b.corpo, ativo: false })
  expect((await chamar('GET', '/clientes')).corpo.total).toBe(1)
  expect((await chamar('GET', '/clientes?situacao=inativos')).corpo.total).toBe(1)
  expect(
    (await db.prepare(`SELECT count(*) n FROM log_auditoria WHERE entidade_id = ?`).bind(a.corpo.id).first())
      .n,
  ).toBe(3)
})

test('impressoras: série única, filtro e painel', async () => {
  const a = await chamar('POST', '/impressoras', impressora({ colorida: true, valorCompraCentavos: 190050 }))
  expect(a.corpo).toMatchObject({
    numeroSerie: 'ABC1',
    colorida: true,
    status: 'disponivel',
    valorCompraCentavos: 190050,
  })
  expect((await chamar('POST', '/impressoras', impressora({ numeroSerie: ' ABC1 ' }))).status).toBe(409)
  await chamar('PUT', `/impressoras/${a.corpo.id}`, { ...a.corpo, status: 'manutencao' })
  expect((await chamar('GET', '/impressoras?status=manutencao')).corpo.total).toBe(1)
  expect((await chamar('GET', '/impressoras?status=locada')).corpo.total).toBe(0)
  expect((await chamar('GET', '/painel')).corpo).toEqual({
    clientesAtivos: 0,
    impressoras: { disponivel: 0, locada: 0, manutencao: 1, baixada: 0 },
  })
})

test('importação: ignora repetidos, aguenta o lote máximo e não grava lote inválido', async () => {
  await chamar('POST', '/clientes', cliente())
  const r = await chamar('POST', '/clientes/importacao', {
    linhas: [
      cliente({ nome: 'Mesmo CNPJ' }),
      { tipo: 'PJ', nome: 'padaria sao josé' },
      { tipo: 'PJ', nome: 'Nova', enderecos: [{ descricao: 'P', logradouro: 'R' }] },
      { tipo: 'PJ', nome: 'NOVA' },
    ],
  })
  expect(r.corpo).toEqual({ inseridos: 1, repetidos: ['Mesmo CNPJ', 'padaria sao josé', 'NOVA'] })

  const linhas = Array.from({ length: 2000 }, (_, i) => impressora({ numeroSerie: `S${i}` }))
  expect((await chamar('POST', '/impressoras/importacao', { linhas })).corpo.inseridos).toBe(2000)
  expect((await chamar('POST', '/impressoras/importacao', { linhas })).corpo.inseridos).toBe(0)
  const p = (await chamar('GET', '/impressoras?pagina=2')).corpo
  expect([p.total, p.itens.length]).toEqual([2000, 50])

  expect(
    (
      await chamar('POST', '/impressoras/importacao', {
        linhas: [impressora({ numeroSerie: 'OK' }), impressora({ marca: '' })],
      })
    ).status,
  ).toBe(400)
  expect((await chamar('GET', '/impressoras?q=ok')).corpo.total).toBe(0)
})

test('recusa envio que não seja JSON', async () => {
  expect((await chamar('POST', '/clientes', cliente(), { tipo: 'text/plain' })).status).toBe(415)
})
