import type { Usuario } from '../../shared/dominio/usuario'
import type { CasosDeUsoClientes } from '../aplicacao/clientes'
import type { CasosDeUsoCobrancas } from '../aplicacao/cobrancas'
import type { CasosDeUsoContas } from '../aplicacao/contas'
import type { CasosDeUsoContratos } from '../aplicacao/contratos'
import type { CasosDeUsoDespesasFixas } from '../aplicacao/despesas-fixas'
import type { CasosDeUsoEstoque } from '../aplicacao/estoque'
import type { CasosDeUsoImpressoras } from '../aplicacao/impressoras'
import type { CasosDeUsoLeituras } from '../aplicacao/leituras'
import type { CasosDeUsoManutencoes } from '../aplicacao/manutencoes'
import type { CasosDeUsoModelos } from '../aplicacao/modelos'
import type { CasosDeUsoPainel } from '../aplicacao/painel'
import type { CasosDeUsoUsuarios } from '../aplicacao/usuarios'

export type Dependencias = {
  clientes: CasosDeUsoClientes
  modelos: CasosDeUsoModelos
  impressoras: CasosDeUsoImpressoras
  usuarios: CasosDeUsoUsuarios
  contratos: CasosDeUsoContratos
  leituras: CasosDeUsoLeituras
  cobrancas: CasosDeUsoCobrancas
  contas: CasosDeUsoContas
  despesasFixas: CasosDeUsoDespesasFixas
  estoque: CasosDeUsoEstoque
  manutencoes: CasosDeUsoManutencoes
  painel: CasosDeUsoPainel
  autenticar: (requisicao: Request) => Promise<string>
}

export type AmbienteHttp = { Variables: { usuario: Usuario } }
