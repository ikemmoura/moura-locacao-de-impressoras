import { useQuery } from '@tanstack/react-query'
import { formatarData } from '../../../../shared/dominio/data'
import { NOME_MOVIMENTO, type Movimento } from '../../../../shared/dominio/estoque'
import { api } from '../../compartilhado/api'
import { Aviso } from '../../compartilhado/ui'

export function UltimosMovimentos({ produtoId }: { produtoId: string }) {
  const { data, error } = useQuery({
    queryKey: ['estoque', produtoId, 'movimentos'],
    queryFn: () => api<Movimento[]>(`/estoque/${produtoId}/movimentos`),
    staleTime: 0,
  })
  if (error) return <Aviso>{error.message}</Aviso>
  if (!data?.length) return null
  return (
    <section className="mt-6">
      <h3 className="font-semibold">Últimos movimentos</h3>
      <ul className="mt-1 divide-y divide-linha">
        {data.map((m) => (
          <li key={m.id} className="flex justify-between gap-4 py-2">
            <span>
              {NOME_MOVIMENTO[m.tipo]}{' '}
              <span className="text-suave">
                em {formatarData(m.data)}
                {m.origem && `, ${m.origem}`}
              </span>
            </span>
            <span className="font-semibold tabular-nums">
              {m.quantidade.toLocaleString('pt-BR', { signDisplay: 'always' })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
