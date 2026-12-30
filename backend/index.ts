import { hojeNoBrasil } from '../shared/dominio/data'
import { CasosDeUsoClientes } from './aplicacao/clientes'
import { CasosDeUsoCobrancas } from './aplicacao/cobrancas'
import { CasosDeUsoContratos } from './aplicacao/contratos'
import { CasosDeUsoImpressoras } from './aplicacao/impressoras'
import { CasosDeUsoLeituras } from './aplicacao/leituras'
import { CasosDeUsoPainel } from './aplicacao/painel'
import { CasosDeUsoUsuarios } from './aplicacao/usuarios'
import { criarApp } from './http/app'
import { autenticarPeloAccess } from './infra/acesso/cloudflare-access'
import { Banco } from './infra/d1/banco'
import { RepositorioClientesD1 } from './infra/d1/repositorio-clientes'
import { RepositorioCobrancasD1 } from './infra/d1/repositorio-cobrancas'
import { RepositorioContratosD1 } from './infra/d1/repositorio-contratos'
import { RepositorioImpressorasD1 } from './infra/d1/repositorio-impressoras'
import { RepositorioLeiturasD1 } from './infra/d1/repositorio-leituras'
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
  const contratos = new RepositorioContratosD1(banco)
  const leituras = new RepositorioLeiturasD1(banco)
  const cobrancas = new RepositorioCobrancasD1(banco)
  const hoje = () => hojeNoBrasil()

  return criarApp({
    clientes: new CasosDeUsoClientes(clientes, contratos, novoId),
    impressoras: new CasosDeUsoImpressoras(impressoras, contratos, novoId),
    usuarios: new CasosDeUsoUsuarios(usuarios, novoId, env.ADMIN_EMAIL),
    contratos: new CasosDeUsoContratos(contratos, clientes, impressoras, leituras, novoId),
    leituras: new CasosDeUsoLeituras(leituras, contratos, novoId, hoje),
    cobrancas: new CasosDeUsoCobrancas(cobrancas, novoId, hoje),
    painel: new CasosDeUsoPainel(clientes, impressoras, cobrancas, hoje),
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
