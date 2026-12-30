import { CasosDeUsoClientes } from './aplicacao/clientes'
import { CasosDeUsoImpressoras } from './aplicacao/impressoras'
import { CasosDeUsoPainel } from './aplicacao/painel'
import { CasosDeUsoUsuarios } from './aplicacao/usuarios'
import { criarApp } from './http/app'
import { autenticarPeloAccess } from './infra/acesso/cloudflare-access'
import { Banco } from './infra/d1/banco'
import { RepositorioClientesD1 } from './infra/d1/repositorio-clientes'
import { RepositorioImpressorasD1 } from './infra/d1/repositorio-impressoras'
import { RepositorioUsuariosD1 } from './infra/d1/repositorio-usuarios'

export type Ambiente = {
  DB: D1Database
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  ADMIN_EMAIL?: string
  DEV_USER_EMAIL?: string
}

/** Único lugar que conhece todas as camadas: escolhe as implementações e conecta tudo. */
export function montarSistema(env: Ambiente) {
  const novoId = () => crypto.randomUUID()
  const banco = new Banco(env.DB)
  const clientes = new RepositorioClientesD1(banco)
  const impressoras = new RepositorioImpressorasD1(banco)
  const usuarios = new RepositorioUsuariosD1(banco)

  return criarApp({
    clientes: new CasosDeUsoClientes(clientes, novoId),
    impressoras: new CasosDeUsoImpressoras(impressoras, novoId),
    usuarios: new CasosDeUsoUsuarios(usuarios, novoId, env.ADMIN_EMAIL),
    painel: new CasosDeUsoPainel(clientes, impressoras),
    autenticar: (requisicao) =>
      autenticarPeloAccess(requisicao, {
        dominioDoTime: env.ACCESS_TEAM_DOMAIN,
        audiencia: env.ACCESS_AUD,
        emailDeDesenvolvimento: env.DEV_USER_EMAIL,
      }),
  })
}

export default {
  fetch: (requisicao, env) => montarSistema(env).fetch(requisicao),
} satisfies ExportedHandler<Ambiente>
