import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { competenciaDe, hojeNoBrasil } from '../../../../shared/dominio/data'
import type { LeituraDoMes } from '../../../../shared/dominio/leitura'
import { api } from '../../compartilhado/api'
import { Aviso, SeletorDeMes, Titulo, Vazio } from '../../compartilhado/ui'
import { CartaoDeLeitura } from './CartaoDeLeitura'

export function PaginaLeituras() {
  const atual = competenciaDe(hojeNoBrasil())
  const [filtros, setFiltros] = useSearchParams()
  const competencia = filtros.get('mes') ?? atual
  const setCompetencia = (mes: string) => setFiltros({ mes }, { replace: true })
  const { data, error } = useQuery({
    queryKey: ['leituras', competencia],
    queryFn: () => api<LeituraDoMes[]>(`/leituras?competencia=${competencia}`),
  })
  const faltam = data?.filter((l) => !l.atual).length
  return (
    <>
      <Titulo acoes={<SeletorDeMes valor={competencia} mudar={setCompetencia} ultimo={atual} />}>
        Leituras
      </Titulo>
      {error && <Aviso>{error.message}</Aviso>}
      {data?.length === 0 && <Vazio>Nenhuma impressora de contrato por páginas neste mês.</Vazio>}
      {data && data.length > 0 && (
        <>
          <p className="mb-3 text-suave">
            {faltam
              ? `Faltam ${faltam} de ${data.length} leituras.`
              : 'Todas as leituras do mês foram feitas.'}
          </p>
          <ul className="grid gap-3">
            {data.map((l) => (
              <CartaoDeLeitura
                key={`${competencia} ${l.instalacaoId}`}
                leitura={l}
                competencia={competencia}
              />
            ))}
          </ul>
        </>
      )}
    </>
  )
}
