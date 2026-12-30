import {
  FileSignature,
  FileUp,
  Gauge,
  LayoutDashboard,
  Printer,
  Receipt,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { Area } from '../../../shared/dominio/usuario'
import { PaginaClientes } from '../funcionalidades/clientes/PaginaClientes'
import { PaginaCobrancas } from '../funcionalidades/cobrancas/PaginaCobrancas'
import { PaginaContrato } from '../funcionalidades/contratos/PaginaContrato'
import { PaginaContratos } from '../funcionalidades/contratos/PaginaContratos'
import { PaginaImportacao } from '../funcionalidades/importacao/PaginaImportacao'
import { PaginaImpressoras } from '../funcionalidades/impressoras/PaginaImpressoras'
import { PaginaLeituras } from '../funcionalidades/leituras/PaginaLeituras'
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
  { rota: '/contratos', nome: 'Contratos', Icone: FileSignature, Pagina: PaginaContratos, area: 'contratos' },
  { rota: '/leituras', nome: 'Leituras', Icone: Gauge, Pagina: PaginaLeituras, area: 'leituras' },
  { rota: '/cobrancas', nome: 'Cobranças', Icone: Receipt, Pagina: PaginaCobrancas, area: 'cobrancas' },
  { rota: '/importar', nome: 'Importar', Icone: FileUp, Pagina: PaginaImportacao, area: 'importacao' },
  { rota: '/usuarios', nome: 'Usuários', Icone: UserCog, Pagina: PaginaUsuarios, area: 'usuarios' },
]

/** Telas abertas a partir de outra, sem item próprio no menu. */
export const PAGINAS_INTERNAS: Pick<PaginaDoSistema, 'rota' | 'Pagina' | 'area'>[] = [
  { rota: '/contratos/:id', Pagina: PaginaContrato, area: 'contratos' },
]
