import type { ContagemPorStatus } from '../dominio/impressora'

export type Pagina<T> = { itens: T[]; total: number; pagina: number; porPagina: number }
export type ResultadoImportacao = { inseridos: number; repetidos: string[] }
export type ResumoPainel = { clientesAtivos: number; impressoras: ContagemPorStatus }
export type RespostaErro = { erro: string; campo?: string }
