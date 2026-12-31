import {
  FileSignature,
  Gauge,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { podeEditar, type Area, type Papel } from '../../../shared/dominio/usuario'
import { PaginaClientes } from '../funcionalidades/clientes/PaginaClientes'
import { PaginaCobrancas } from '../funcionalidades/cobrancas/PaginaCobrancas'
import { PaginaTodasCobrancas } from '../funcionalidades/cobrancas/PaginaTodasCobrancas'
import { PaginaContrato } from '../funcionalidades/contratos/PaginaContrato'
import { PaginaContratos } from '../funcionalidades/contratos/PaginaContratos'
import { PaginaDespesas } from '../funcionalidades/despesas/PaginaDespesas'
import { PaginaDespesasFixas } from '../funcionalidades/despesas/PaginaDespesasFixas'
import { PaginaEstoque } from '../funcionalidades/estoque/PaginaEstoque'
import { PaginaImportacao } from '../funcionalidades/importacao/PaginaImportacao'
import { PaginaImpressoras } from '../funcionalidades/impressoras/PaginaImpressoras'
import { PaginaLeituras } from '../funcionalidades/leituras/PaginaLeituras'
import { PaginaOrdem } from '../funcionalidades/ordens/PaginaOrdem'
import { PaginaOrdens } from '../funcionalidades/ordens/PaginaOrdens'
import { PaginaPainel } from '../funcionalidades/painel/PaginaPainel'
import { PaginaUsuarios } from '../funcionalidades/usuarios/PaginaUsuarios'
import { PaginaVenda } from '../funcionalidades/vendas/PaginaVenda'
import { PaginaVendas } from '../funcionalidades/vendas/PaginaVendas'
import { SeloDeAvisos } from './SeloDeAvisos'

/** Quem pode abrir uma tela. Sem `area`, todos. */
export type Restricao = {
  /** Só para quem pode editar esta área. */
  area?: Area
  /** Não para quem pode editar esta outra área, que já inclui a tela. */
  incluidaEm?: Area
}
export type Tela = Restricao & { rota: string; Pagina: ComponentType }
export type Aba = Tela & { nome: string }

type NoMenu = {
  rota: string
  nome: string
  Icone: LucideIcon
  /** Contador ao lado do nome. */
  Selo?: ComponentType
}
/** Um item abre uma tela ou um grupo de abas. */
export type ItemDoMenu = NoMenu & (Tela | { abas: Aba[] })

const MENU: ItemDoMenu[] = [
  { rota: '/', nome: 'Painel', Icone: LayoutDashboard, Pagina: PaginaPainel },
  { rota: '/clientes', nome: 'Clientes', Icone: Users, Pagina: PaginaClientes },
  { rota: '/contratos', nome: 'Contratos', Icone: FileSignature, Pagina: PaginaContratos, area: 'contratos' },
  {
    rota: '/leituras',
    nome: 'Contadores',
    Icone: Gauge,
    Pagina: PaginaLeituras,
    area: 'leituras',
    incluidaEm: 'cobrancas',
  },
  { rota: '/cobrancas', nome: 'Cobranças', Icone: Receipt, Pagina: PaginaCobrancas, area: 'cobrancas' },
  { rota: '/ordens', nome: 'Ordens de serviço', Icone: Wrench, Pagina: PaginaOrdens, area: 'ordens' },
  { rota: '/vendas', nome: 'Vendas', Icone: ShoppingCart, Pagina: PaginaVendas, area: 'vendas' },
  {
    rota: '/despesas',
    nome: 'Despesas',
    Icone: Wallet,
    Pagina: PaginaDespesas,
    area: 'despesas',
    Selo: SeloDeAvisos,
  },
  {
    rota: '/estoque',
    nome: 'Estoque',
    Icone: Package,
    abas: [
      { rota: '/estoque/impressoras', nome: 'Impressoras', Pagina: PaginaImpressoras, area: 'impressoras' },
      { rota: '/estoque/produtos', nome: 'Produtos', Pagina: PaginaEstoque, area: 'estoque' },
    ],
  },
  {
    rota: '/configuracoes',
    nome: 'Configurações',
    Icone: Settings,
    abas: [
      { rota: '/configuracoes/usuarios', nome: 'Usuários', Pagina: PaginaUsuarios, area: 'usuarios' },
      { rota: '/configuracoes/importar', nome: 'Importar', Pagina: PaginaImportacao, area: 'importacao' },
    ],
  },
]

/** Telas abertas a partir de outra, sem item próprio no menu. */
const TELAS_INTERNAS: Tela[] = [
  { rota: '/contratos/:id', Pagina: PaginaContrato, area: 'contratos' },
  { rota: '/cobrancas/todas', Pagina: PaginaTodasCobrancas, area: 'cobrancas' },
  { rota: '/ordens/:id', Pagina: PaginaOrdem, area: 'ordens' },
  { rota: '/vendas/:id', Pagina: PaginaVenda, area: 'vendas' },
  { rota: '/despesas/fixas', Pagina: PaginaDespesasFixas, area: 'despesas' },
]

const podeAbrir =
  (papel: Papel) =>
  ({ area, incluidaEm }: Restricao) =>
    (!area || podeEditar(papel, area)) && !(incluidaEm && podeEditar(papel, incluidaEm))

/** O menu do perfil. Um grupo sem nenhuma aba permitida não aparece. */
export function menuDo(papel: Papel): ItemDoMenu[] {
  const permitida = podeAbrir(papel)
  return MENU.flatMap((item): ItemDoMenu[] => {
    if (!('abas' in item)) return permitida(item) ? [item] : []
    const abas = item.abas.filter(permitida)
    return abas.length ? [{ ...item, abas }] : []
  })
}

export const telasInternasDo = (papel: Papel) => TELAS_INTERNAS.filter(podeAbrir(papel))
