import type { Usuario } from '../../shared/dominio/usuario'
import type { CasosDeUsoClientes } from '../aplicacao/clientes'
import type { CasosDeUsoImpressoras } from '../aplicacao/impressoras'
import type { CasosDeUsoPainel } from '../aplicacao/painel'
import type { CasosDeUsoUsuarios } from '../aplicacao/usuarios'

export type Dependencias = {
  clientes: CasosDeUsoClientes
  impressoras: CasosDeUsoImpressoras
  usuarios: CasosDeUsoUsuarios
  painel: CasosDeUsoPainel
  autenticar: (requisicao: Request) => Promise<string>
}

export type AmbienteHttp = { Variables: { usuario: Usuario } }
