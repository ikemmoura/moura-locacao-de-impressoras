import { FileUp, LayoutDashboard, Printer, UserCog, Users, type LucideIcon } from 'lucide-react'
import type { ComponentType } from 'react'
import type { Area } from '../../../shared/dominio/usuario'
import { PaginaClientes } from '../funcionalidades/clientes/PaginaClientes'
import { PaginaImportacao } from '../funcionalidades/importacao/PaginaImportacao'
import { PaginaImpressoras } from '../funcionalidades/impressoras/PaginaImpressoras'
import { PaginaPainel } from '../funcionalidades/painel/PaginaPainel'
import { PaginaUsuarios } from '../funcionalidades/usuarios/PaginaUsuarios'

export type PaginaDoSistema = {
  rota: string
  nome: string
  Icone: LucideIcon
  Pagina: ComponentType
  /** Só aparece para quem pode editar esta área. */
  area?: Area
}

export const PAGINAS: PaginaDoSistema[] = [
  { rota: '/', nome: 'Painel', Icone: LayoutDashboard, Pagina: PaginaPainel },
  { rota: '/clientes', nome: 'Clientes', Icone: Users, Pagina: PaginaClientes },
  { rota: '/impressoras', nome: 'Impressoras', Icone: Printer, Pagina: PaginaImpressoras },
  { rota: '/importar', nome: 'Importar', Icone: FileUp, Pagina: PaginaImportacao, area: 'importacao' },
  { rota: '/usuarios', nome: 'Usuários', Icone: UserCog, Pagina: PaginaUsuarios, area: 'usuarios' },
]
