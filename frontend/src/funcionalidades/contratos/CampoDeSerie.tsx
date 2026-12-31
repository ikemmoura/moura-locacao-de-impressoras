import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import type { Pagina } from '../../../../shared/contratos/respostas'
import type { Impressora } from '../../../../shared/dominio/impressora'
import type { Modelo } from '../../../../shared/dominio/modelo'
import { api } from '../../compartilhado/api'
import { Campo } from '../../compartilhado/ui'

type Props = { modelo: Modelo | undefined; valor: string; mudar: (v: string) => void }

/** Sugere os números das máquinas do modelo que voltaram de outro contrato e estão livres. */
export function CampoDeSerie({ modelo, valor, mudar }: Props) {
  const sugestoes = useId()
  const { data } = useQuery({
    queryKey: ['modelos', modelo?.id, 'livres'],
    queryFn: () => api<Pagina<Impressora>>(`/modelos/${modelo!.id}/impressoras?livre=1`),
    enabled: modelo !== undefined,
  })
  return (
    <>
      <Campo
        rotulo="Número de série"
        nome="numeroSerie"
        autoCapitalize="characters"
        autoComplete="off"
        list={sugestoes}
        value={valor}
        mudar={mudar}
      />
      <datalist id={sugestoes}>
        {data?.itens.map((i) => (
          <option key={i.id} value={i.numeroSerie} />
        ))}
      </datalist>
    </>
  )
}
