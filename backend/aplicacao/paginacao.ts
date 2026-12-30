import type { Pagina } from '../../shared/contratos/respostas'
import type { Listagem, Recorte } from './portas'

const POR_PAGINA = 50

export const recorteDaPagina = (pagina: number, busca?: string): Recorte => ({
  busca,
  limite: POR_PAGINA,
  pular: (pagina - 1) * POR_PAGINA,
})

export const montarPagina = <T>(listagem: Listagem<T>, pagina: number): Pagina<T> => ({
  ...listagem,
  pagina,
  porPagina: POR_PAGINA,
})
