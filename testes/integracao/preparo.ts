import { readdirSync, readFileSync } from 'node:fs'
import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { afterAll, beforeAll, beforeEach, test, vi } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { montarSistema } from '../../backend/index'

const DOMINIO = 'teste.cloudflareaccess.com'
let proxy: Awaited<ReturnType<typeof getPlatformProxy>>
export let db: any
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
    'movimentos_estoque',
    'produtos',
    'contas',
    'despesas_fixas',
    'cobranca_impressoras',
    'cobrancas',
    'ordens',
    'vendas',
    'leituras',
    'contrato_impressoras',
    'contratos',
    'log_auditoria',
    'cliente_contatos',
    'cliente_enderecos',
    'clientes',
    'impressoras',
    'modelos',
    'usuarios',
  ])
    await db.prepare(`DELETE FROM ${t}`).run()
})

export const token = (email: string, aud = 'aud', exp = '5m') =>
  new SignJWT({ email })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(`https://${DOMINIO}`)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(chave)

export async function chamar(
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
