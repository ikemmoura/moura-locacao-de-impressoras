import type { Usuario } from '../../shared/dominio/usuario'
import type { CasosDeUsoClientes } from '../aplicacao/clientes'
import type { CasosDeUsoCobrancas } from '../aplicacao/cobrancas'
import type { CasosDeUsoContratos } from '../aplicacao/contratos'
import type { CasosDeUsoImpressoras } from '../aplicacao/impressoras'
import type { CasosDeUsoLeituras } from '../aplicacao/leituras'
import type { CasosDeUsoPainel } from '../aplicacao/painel'
import type { CasosDeUsoUsuarios } from '../aplicacao/usuarios'

export type Dependencias = {
  clientes: CasosDeUsoClientes
  impressoras: CasosDeUsoImpressoras
  usuarios: CasosDeUsoUsuarios
  contratos: CasosDeUsoContratos
  leituras: CasosDeUsoLeituras
  cobrancas: CasosDeUsoCobrancas
  painel: CasosDeUsoPainel
  autenticar: (requisicao: Request) => Promise<string>
}

export type AmbienteHttp = { Variables: { usuario: Usuario } }
