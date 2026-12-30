import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { ErroAplicacao } from '../../aplicacao/erros'

export type ConfiguracaoAccess = {
  dominioDoTime?: string
  audiencia?: string
  emailDeDesenvolvimento?: string
}

const HOSTS_LOCAIS = ['localhost', '127.0.0.1']
const chavesPorDominio = new Map<string, JWTVerifyGetKey>()

function chavesDe(dominio: string): JWTVerifyGetKey {
  const conhecidas = chavesPorDominio.get(dominio)
  if (conhecidas) return conhecidas
  const chaves = createRemoteJWKSet(new URL(`https://${dominio}/cdn-cgi/access/certs`))
  chavesPorDominio.set(dominio, chaves)
  return chaves
}

/** Descobre o e-mail de quem fez a requisição a partir do token assinado pelo Cloudflare Access. */
export async function autenticarPeloAccess(requisicao: Request, config: ConfiguracaoAccess): Promise<string> {
  const host = new URL(requisicao.url).hostname
  if (config.emailDeDesenvolvimento && HOSTS_LOCAIS.includes(host)) return config.emailDeDesenvolvimento

  if (!config.dominioDoTime || !config.audiencia)
    throw new ErroAplicacao('indisponivel', 'Login ainda não configurado no servidor')

  const token = requisicao.headers.get('Cf-Access-Jwt-Assertion')
  const email = token && (await emailDoToken(token, config.dominioDoTime, config.audiencia))
  if (!email)
    throw new ErroAplicacao(
      'nao-autenticado',
      'Sessão inválida ou expirada. Recarregue a página para entrar.',
    )
  return email
}

async function emailDoToken(token: string, dominio: string, audience: string): Promise<string | undefined> {
  try {
    const { payload } = await jwtVerify(token, chavesDe(dominio), { issuer: `https://${dominio}`, audience })
    return typeof payload.email === 'string' ? payload.email : undefined
  } catch (erro) {
    console.warn('Token do Access recusado:', erro)
    return undefined
  }
}
