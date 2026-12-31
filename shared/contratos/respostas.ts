import type { ImpressoraDoMes, ResumoCobranca, TotaisCobranca } from '../dominio/cobranca'
import type { TotaisContas } from '../dominio/despesa'
import type { TotaisDeImpressoras } from '../dominio/modelo'
import type { LeituraDoMes } from '../dominio/leitura'

export type Pagina<T> = { itens: T[]; total: number; pagina: number; porPagina: number }
export type ResultadoImportacao = { inseridos: number; repetidos: string[] }
export type ResumoPainel = {
  clientesAtivos: number
  impressoras: TotaisDeImpressoras
  produtosAcabando: number
  ordensEmAndamento: number
  /** Totais de dinheiro, só para quem pode ver o faturamento. */
  financeiro?: TotaisCobranca
  despesas?: TotaisContas
}
/** Tudo de um contrato em um mês: o que falta cobrar e o que já foi cobrado. */
export type ContratoDoMes = {
  contratoId: string
  contratoNumero: number
  clienteNome: string
  /** `leitura` só existe para as impressoras por páginas. */
  impressoras: (ImpressoraDoMes & { leitura: LeituraDoMes | null })[]
  cobrancas: ResumoCobranca[]
}
export type ResultadoGeracao = { geradas: number }
export type RespostaErro = { erro: string; campo?: string }
