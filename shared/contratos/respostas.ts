import type { Pendencia } from '../dominio/cobranca'
import type { TotaisCobranca } from '../dominio/cobranca'
import type { TotaisContas } from '../dominio/despesa'
import type { ContagemPorStatus } from '../dominio/impressora'

export type Pagina<T> = { itens: T[]; total: number; pagina: number; porPagina: number }
export type ResultadoImportacao = { inseridos: number; repetidos: string[] }
export type ResumoPainel = {
  clientesAtivos: number
  impressoras: ContagemPorStatus
  manutencoesAbertas: number
  produtosAcabando: number
  /** Ausente para quem não pode ver valores. */
  financeiro?: TotaisCobranca
  despesas?: TotaisContas
}
export type PendenciaDeContrato = Pendencia & {
  contratoId: string
  contratoNumero: number
  clienteNome: string
}
export type ResultadoGeracao = {
  geradas: number
  pendencias: PendenciaDeContrato[]
}
export type RespostaErro = { erro: string; campo?: string }
