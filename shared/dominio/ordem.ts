import type { ClienteDoDocumento } from './cliente'
import type { CobrancaDoDocumento, ItemCobranca } from './cobranca'
import { cobrarItens, somarItens, type Item } from './item'

export const STATUS_ORDEM = ['aberta', 'pronta', 'entregue', 'cancelada'] as const
export type StatusOrdem = (typeof STATUS_ORDEM)[number]
export const NOME_STATUS_ORDEM: Record<StatusOrdem, string> = {
  aberta: 'Aberta',
  pronta: 'Pronta',
  entregue: 'Entregue',
  cancelada: 'Cancelada',
}

/** O que se anota quando o equipamento chega. */
export type DadosRecepcao = {
  equipamento: string
  numeroSerie: string | null
  defeito: string
  observacoes: string | null
}
export type Ordem = DadosRecepcao & {
  id: string
  numero: number
  clienteId: string
  servico: string | null
  pecas: Item[]
  maoDeObraCentavos: number
  status: StatusOrdem
  abertaEm: string
  entregueEm: string | null
  /** Muda a cada gravação: impede que duas ao mesmo tempo movam o estoque em dobro. */
  versao: number
}
export type ResumoOrdem = Pick<Ordem, 'id' | 'numero' | 'equipamento' | 'status' | 'abertaEm'> & {
  clienteNome: string
  totalCentavos: number
}
export type OrdemDetalhada = Ordem & {
  cliente: ClienteDoDocumento
  /** A que está valendo; `null` antes da entrega, sem valor a cobrar ou se foi cancelada. */
  cobranca: CobrancaDoDocumento | null
}

/** Enquanto está em andamento, a ordem pode ser alterada. */
export const emAndamento = ({ status }: Pick<Ordem, 'status'>) => status === 'aberta' || status === 'pronta'

export const totalDaOrdem = ({ pecas, maoDeObraCentavos }: Pick<Ordem, 'pecas' | 'maoDeObraCentavos'>) =>
  maoDeObraCentavos + somarItens(pecas)

export function itensDaCobranca(ordem: Pick<Ordem, 'pecas' | 'maoDeObraCentavos'>): ItemCobranca[] {
  const maoDeObra = { descricao: 'Mão de obra', valorCentavos: ordem.maoDeObraCentavos }
  return [...(maoDeObra.valorCentavos ? [maoDeObra] : []), ...cobrarItens(ordem.pecas)]
}
