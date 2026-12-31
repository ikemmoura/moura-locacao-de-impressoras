import { useQuery } from '@tanstack/react-query'
import { useId } from 'react'
import type { Cliente } from '../../../../shared/dominio/cliente'
import type { ContratoDetalhado } from '../../../../shared/dominio/contrato'
import { setoresDe } from '../../../../shared/dominio/setor'
import { api } from '../../compartilhado/api'
import { Campo, Selecao } from '../../compartilhado/ui'

export type Lugar = { enderecoId: string; setor: string }

export const lerLugar = ({ enderecoId, setor }: Lugar) => ({ enderecoId: enderecoId || null, setor })

/** Endereço e setor da impressora. Sugere os setores que o contrato já tem. */
export function CamposDeLugar(p: {
  contrato: ContratoDetalhado
  valor: Lugar
  mudar: (lugar: Lugar) => void
}) {
  const { data: cliente } = useQuery({
    queryKey: ['clientes', p.contrato.clienteId],
    queryFn: () => api<Cliente>(`/clientes/${p.contrato.clienteId}`),
  })
  const sugestoes = useId()
  return (
    <>
      <Selecao
        rotulo="Local"
        nome="enderecoId"
        valor={p.valor.enderecoId}
        opcoes={[
          ['', 'Não informado'],
          ...(cliente?.enderecos ?? []).map((e) => [e.id, e.descricao] as const),
        ]}
        mudar={(enderecoId) => p.mudar({ ...p.valor, enderecoId })}
      />
      <Campo
        rotulo="Setor"
        nome="setor"
        dica="Opcional. Exemplo: Educação"
        list={sugestoes}
        autoComplete="off"
        value={p.valor.setor}
        mudar={(setor) => p.mudar({ ...p.valor, setor })}
      />
      <datalist id={sugestoes}>
        {setoresDe(p.contrato.instalacoes).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </>
  )
}
