import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import type { Pagina } from '../../../shared/contratos/respostas'
import { api } from './api'

/** Lista paginada cujos filtros ficam no endereço da página. */
export function useLista<T>(recurso: string) {
  const [filtros, setFiltros] = useSearchParams()
  const consulta = useQuery({
    queryKey: [recurso, 'lista', filtros.toString()],
    queryFn: () => api<Pagina<T>>(`/${recurso}?${filtros}`),
    placeholderData: keepPreviousData,
  })
  const filtrar = (chave: string, valor: string) =>
    setFiltros(
      (antes) => {
        const n = new URLSearchParams(antes)
        if (valor) n.set(chave, valor)
        else n.delete(chave)
        if (chave !== 'pagina') n.delete('pagina')
        return n
      },
      { replace: true },
    )
  return { ...consulta, filtros, filtrar }
}
