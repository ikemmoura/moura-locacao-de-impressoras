import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { autenticarPeloAccess } from './cloudflare-access'

const DOMINIO = 'time.cloudflareaccess.com'
const CONFIG = { dominioDoTime: DOMINIO, audiencia: 'aud' }
let chave: CryptoKey

beforeAll(async () => {
  const par = await generateKeyPair('RS256')
  chave = par.privateKey
  const jwk = { ...(await exportJWK(par.publicKey)), kid: 'k1', alg: 'RS256' }
  vi.stubGlobal('fetch', async () => Response.json({ keys: [jwk] }))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterAll(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const token = ({ aud = 'aud', emissor = `https://${DOMINIO}`, validade = '5m' } = {}) =>
  new SignJWT({ email: 'a@x.com' })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(emissor)
    .setAudience(aud)
    .setExpirationTime(validade)
    .sign(chave)
const requisicao = (jwt?: string, url = 'https://sistema.x.com/api/eu') =>
  new Request(url, { headers: jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {} })

test('devolve o e-mail de um token válido', async () => {
  expect(await autenticarPeloAccess(requisicao(await token()), CONFIG)).toBe('a@x.com')
})
test('recusa token ausente, falso, vencido ou de outro lugar', async () => {
  const ruins = [
    undefined,
    'lixo',
    await token({ validade: '-1m' }),
    await token({ aud: 'outro' }),
    await token({ emissor: 'https://outro.com' }),
  ]
  for (const jwt of ruins)
    await expect(autenticarPeloAccess(requisicao(jwt), CONFIG)).rejects.toMatchObject({
      tipo: 'nao-autenticado',
    })
})
test('sem configuração, ninguém entra', async () => {
  await expect(autenticarPeloAccess(requisicao(await token()), {})).rejects.toMatchObject({
    tipo: 'indisponivel',
  })
})
test('login de desenvolvimento só vale em localhost', async () => {
  const config = { ...CONFIG, emailDeDesenvolvimento: 'dev@x.com' }
  expect(await autenticarPeloAccess(requisicao(undefined, 'http://localhost:5173/api/eu'), config)).toBe(
    'dev@x.com',
  )
  await expect(autenticarPeloAccess(requisicao(), config)).rejects.toMatchObject({ tipo: 'nao-autenticado' })
})
