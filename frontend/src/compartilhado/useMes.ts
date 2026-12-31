import { useSearchParams } from 'react-router'
import { competenciaDe, hojeNoBrasil } from '../../../shared/dominio/data'

/** O mês escolhido fica no endereço da página; sem ele, vale o mês atual. */
export function useMes() {
  const [filtros, setFiltros] = useSearchParams()
  const atual = competenciaDe(hojeNoBrasil())
  const mudar = (mes: string) => setFiltros({ mes }, { replace: true })
  return { mes: filtros.get('mes') ?? atual, atual, mudar }
}
