import {
  FileSignature,
  FileUp,
  Gauge,
  LayoutDashboard,
  Package,
  Printer,
  Receipt,
  UserCog,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { Area } from '../../../shared/dominio/usuario'
import { PaginaClientes } from '../funcionalidades/clientes/PaginaClientes'
import { PaginaCobrancas } from '../funcionalidades/cobrancas/PaginaCobrancas'
import { PaginaContrato } from '../funcionalidades/contratos/PaginaContrato'
import { PaginaContratos } from '../funcionalidades/contratos/PaginaContratos'
import { PaginaDespesas } from '../funcionalidades/despesas/PaginaDespesas'
import { PaginaDespesasFixas } from '../funcionalidades/despesas/PaginaDespesasFixas'
import { PaginaEstoque } from '../funcionalidades/estoque/PaginaEstoque'
import { PaginaProduto } from '../funcionalidades/estoque/PaginaProduto'
import { PaginaImportacao } from '../funcionalidades/importacao/PaginaImportacao'
import { PaginaImpressoras } from '../funcionalidades/impressoras/PaginaImpressoras'
import { PaginaModelo } from '../funcionalidades/impressoras/PaginaModelo'
import { PaginaLeituras } from '../funcionalidades/leituras/PaginaLeituras'
import { PaginaManutencao } from '../funcionalidades/manutencao/PaginaManutencao'
import { PaginaManutencoes } from '../funcionalidades/manutencao/PaginaManutencoes'
import { PaginaPainel } from '../funcionalidades/painel/PaginaPainel'
import { PaginaUsuarios } from '../funcionalidades/usuarios/PaginaUsuarios'
import { SeloDeAvisos } from './SeloDeAvisos'

export type PaginaDoSistema = {
  rota: string
  nome: string
  Icone: LucideIcon
  Pagina: ComponentType
  /** Só aparece para quem pode editar esta área. */
  area?: Area
  /** Contador ao lado do nome. */
  Selo?: ComponentType
}

export const PAGINAS: PaginaDoSistema[] = [
  { rota: '/', nome: 'Painel', Icone: LayoutDashboard, Pagina: PaginaPainel },
  { rota: '/clientes', nome: 'Clientes', Icone: Users, Pagina: PaginaClientes },
  { rota: '/impressoras', nome: 'Impressoras', Icone: Printer, Pagina: PaginaImpressoras },
  { rota: '/contratos', nome: 'Contratos', Icone: FileSignature, Pagina: PaginaContratos, area: 'contratos' },
  { rota: '/leituras', nome: 'Leituras', Icone: Gauge, Pagina: PaginaLeituras, area: 'leituras' },
  { rota: '/cobrancas', nome: 'Cobranças', Icone: Receipt, Pagina: PaginaCobrancas, area: 'cobrancas' },
  {
    rota: '/despesas',
    nome: 'Despesas',
    Icone: Wallet,
    Pagina: PaginaDespesas,
    area: 'despesas',
    Selo: SeloDeAvisos,
  },
  { rota: '/manutencoes', nome: 'Manutenção', Icone: Wrench, Pagina: PaginaManutencoes, area: 'manutencoes' },
  { rota: '/estoque', nome: 'Estoque', Icone: Package, Pagina: PaginaEstoque, area: 'estoque' },
  { rota: '/importar', nome: 'Importar', Icone: FileUp, Pagina: PaginaImportacao, area: 'importacao' },
  { rota: '/usuarios', nome: 'Usuários', Icone: UserCog, Pagina: PaginaUsuarios, area: 'usuarios' },
]

/** Telas abertas a partir de outra, sem item próprio no menu. */
export const PAGINAS_INTERNAS: Pick<PaginaDoSistema, 'rota' | 'Pagina' | 'area'>[] = [
  { rota: '/impressoras/:id', Pagina: PaginaModelo },
  { rota: '/contratos/:id', Pagina: PaginaContrato, area: 'contratos' },
  { rota: '/manutencoes/:id', Pagina: PaginaManutencao, area: 'manutencoes' },
  { rota: '/estoque/:id', Pagina: PaginaProduto, area: 'estoque' },
  { rota: '/despesas/fixas', Pagina: PaginaDespesasFixas, area: 'despesas' },
]
