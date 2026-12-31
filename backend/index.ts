import { hojeNoBrasil } from '../shared/dominio/data'
import { CasosDeUsoClientes } from './aplicacao/clientes'
import { CasosDeUsoCobrancas } from './aplicacao/cobrancas'
import { CasosDeUsoContas } from './aplicacao/contas'
import { CasosDeUsoContratos } from './aplicacao/contratos'
import { CasosDeUsoDespesasFixas } from './aplicacao/despesas-fixas'
import { CasosDeUsoEstoque } from './aplicacao/estoque'
import { CasosDeUsoLeituras } from './aplicacao/leituras'
import { CasosDeUsoModelos } from './aplicacao/modelos'
import { CasosDeUsoOrdens } from './aplicacao/ordens'
import { ItensDoEstoque } from './aplicacao/itens'
import { CasosDeUsoVendas } from './aplicacao/vendas'
import { CasosDeUsoPainel } from './aplicacao/painel'
import { RotinaDiaria } from './aplicacao/rotina-diaria'
import { CasosDeUsoUsuarios } from './aplicacao/usuarios'
import { criarApp } from './http/app'
import { autenticarPeloAccess } from './infra/acesso/cloudflare-access'
import { Banco } from './infra/d1/banco'
import { RepositorioClientesD1 } from './infra/d1/repositorio-clientes'
import { RepositorioCobrancasD1 } from './infra/d1/repositorio-cobrancas'
import { RepositorioContasD1 } from './infra/d1/repositorio-contas'
import { RepositorioContratosD1 } from './infra/d1/repositorio-contratos'
import { RepositorioDespesasFixasD1 } from './infra/d1/repositorio-despesas-fixas'
import { RepositorioEstoqueD1 } from './infra/d1/repositorio-estoque'
import { RepositorioImpressorasD1 } from './infra/d1/repositorio-impressoras'
import { RepositorioLeiturasD1 } from './infra/d1/repositorio-leituras'
import { RepositorioModelosD1 } from './infra/d1/repositorio-modelos'
import { RepositorioOrdensD1 } from './infra/d1/repositorio-ordens'
import { RepositorioVendasD1 } from './infra/d1/repositorio-vendas'
import { RepositorioUsuariosD1 } from './infra/d1/repositorio-usuarios'
import { criarCarteiro } from './infra/email/cloudflare-email'

export type Ambiente = {
  DB: D1Database
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  ADMIN_EMAIL?: string
  DEV_USER_EMAIL?: string
  EMAIL?: SendEmail
  EMAIL_REMETENTE?: string
}

const novoId = () => crypto.randomUUID()
const hoje = () => hojeNoBrasil()

/** Único lugar que conhece todas as camadas: escolhe as implementações e conecta tudo. */
export function montarSistema(env: Ambiente) {
  const banco = new Banco(env.DB)
  const clientes = new RepositorioClientesD1(banco)
  const modelos = new RepositorioModelosD1(banco)
  const impressoras = new RepositorioImpressorasD1(banco)
  const usuarios = new RepositorioUsuariosD1(banco)
  const contratos = new RepositorioContratosD1(banco)
  const leituras = new RepositorioLeiturasD1(banco)
  const cobrancas = new RepositorioCobrancasD1(banco)
  const contas = new RepositorioContasD1(banco)
  const despesasFixas = new RepositorioDespesasFixasD1(banco)
  const produtos = new RepositorioEstoqueD1(banco)
  const ordens = new RepositorioOrdensD1(banco)
  const itens = new ItensDoEstoque(produtos, novoId, hoje)

  return criarApp({
    clientes: new CasosDeUsoClientes(clientes, contratos, novoId),
    modelos: new CasosDeUsoModelos(modelos, impressoras, novoId),
    usuarios: new CasosDeUsoUsuarios(usuarios, novoId, env.ADMIN_EMAIL),
    contratos: new CasosDeUsoContratos(contratos, clientes, impressoras, modelos, leituras, novoId),
    leituras: new CasosDeUsoLeituras(leituras, contratos, novoId, hoje),
    cobrancas: new CasosDeUsoCobrancas(cobrancas, leituras, novoId, hoje),
    contas: new CasosDeUsoContas(contas, novoId, hoje),
    despesasFixas: new CasosDeUsoDespesasFixas(despesasFixas, novoId, hoje),
    estoque: new CasosDeUsoEstoque(produtos, novoId, hoje),
    ordens: new CasosDeUsoOrdens(ordens, clientes, itens, novoId, hoje),
    vendas: new CasosDeUsoVendas(new RepositorioVendasD1(banco), clientes, itens, novoId, hoje),
    painel: new CasosDeUsoPainel(clientes, modelos, cobrancas, contas, produtos, ordens, hoje),
    autenticar: (requisicao) =>
      autenticarPeloAccess(requisicao, {
        dominioDoTime: env.ACCESS_TEAM_DOMAIN,
        audiencia: env.ACCESS_AUD,
        emailDeDesenvolvimento: env.DEV_USER_EMAIL,
      }),
  })
}

export function montarRotinaDiaria(env: Ambiente): RotinaDiaria {
  const banco = new Banco(env.DB)
  return new RotinaDiaria(
    new RepositorioDespesasFixasD1(banco),
    new RepositorioContasD1(banco),
    new RepositorioUsuariosD1(banco),
    criarCarteiro(env.EMAIL, env.EMAIL_REMETENTE),
    novoId,
    hoje,
  )
}

export default {
  fetch: (requisicao, env) => montarSistema(env).fetch(requisicao),
  scheduled: (_evento, env) => montarRotinaDiaria(env).executar(),
} satisfies ExportedHandler<Ambiente>
