import type { ClienteDoDocumento } from './cliente'
import type { CobrancaDoDocumento, ItemCobranca } from './cobranca'
import { cobrarItens, somarItens, type Item } from './item'

/** Como aparece a venda sem cliente. */
export const VENDA_NO_BALCAO = 'Balcão'

/** Registrada de uma vez. Para corrigir, cancela-se e registra-se outra. */
export type Venda = {
  id: string
  numero: number
  /** `null` na venda de balcão. */
  clienteId: string | null
  itens: Item[]
  descontoCentavos: number
  data: string
  canceladaEm: string | null
  /** Muda a cada gravação: impede cancelar duas vezes e devolver os produtos em dobro. */
  versao: number
}
export type ResumoVenda = Pick<Venda, 'id' | 'numero' | 'data' | 'canceladaEm'> & {
  clienteNome: string
  descricao: string
  totalCentavos: number
  cobranca: Pick<CobrancaDoDocumento, 'status' | 'vencimento'> | null
}
export type VendaDetalhada = Venda & {
  cliente: ClienteDoDocumento | null
  /** A que está valendo; `null` se foi cancelada ou se não havia valor a cobrar. */
  cobranca: CobrancaDoDocumento | null
}

type Valores = Pick<Venda, 'itens' | 'descontoCentavos'>

/** Negativo se o desconto passa do valor dos produtos. */
export const totalDaVenda = ({ itens, descontoCentavos }: Valores) => somarItens(itens) - descontoCentavos

export function itensDaCobrancaDaVenda({ itens, descontoCentavos }: Valores): ItemCobranca[] {
  const desconto = { descricao: 'Desconto', valorCentavos: -descontoCentavos }
  return [...cobrarItens(itens), ...(descontoCentavos ? [desconto] : [])]
}

/** "2x Toner 26A e mais 1" */
export function descreverItens([primeiro, ...outros]: Item[]): string {
  if (!primeiro) return ''
  return `${primeiro.quantidade}x ${primeiro.descricao}${outros.length ? ` e mais ${outros.length}` : ''}`
}
