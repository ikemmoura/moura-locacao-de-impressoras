import { useQuery } from '@tanstack/react-query'
import type { LeituraDoMes } from '../../../../shared/dominio/leitura'
import { api } from '../../compartilhado/api'
import { Aviso, SeletorDeMes, Titulo, Vazio } from '../../compartilhado/ui'
import { useMes } from '../../compartilhado/useMes'
import { CartaoDeLeitura } from './CartaoDeLeitura'

export function PaginaLeituras() {
  const { mes: competencia, atual, mudar } = useMes()
  const { data, error } = useQuery({
    queryKey: ['leituras', competencia],
    queryFn: () => api<LeituraDoMes[]>(`/leituras?competencia=${competencia}`),
  })
  const faltam = data?.filter((l) => l.atual === null).length
  return (
    <>
      <Titulo acoes={<SeletorDeMes valor={competencia} mudar={mudar} ultimo={atual} />}>Contadores</Titulo>
      {error && <Aviso>{error.message}</Aviso>}
      {data?.length === 0 && <Vazio>Nenhuma impressora cobrada por páginas neste mês.</Vazio>}
      {data && data.length > 0 && (
        <>
          <p className="mb-3 text-suave">
            {faltam
              ? `Faltam ${faltam} de ${data.length} contadores.`
              : 'Todos os contadores do mês foram informados.'}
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
