import { useQuery } from '@tanstack/react-query'
import type { Cliente } from '../../../../shared/dominio/cliente'
import { formatarDocumento } from '../../../../shared/dominio/documento'
import { api } from '../../compartilhado/api'
import { Aviso, JanelaFormulario } from '../../compartilhado/ui'
import { FormularioCliente } from './FormularioCliente'

export function EditarCliente({ id, fechar }: { id: string; fechar: () => void }) {
  // Sem cache (gcTime 0): editar sempre a versão mais recente do cadastro.
  const { data, error } = useQuery({
    queryKey: ['clientes', id],
    queryFn: () => api<Cliente>(`/clientes/${id}`),
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  if (error)
    return (
      <JanelaFormulario titulo="Cliente" fechar={fechar} podeSalvar={false} salvar={async () => {}}>
        <Aviso>{error.message}</Aviso>
      </JanelaFormulario>
    )
  return data ? (
    <FormularioCliente
      id={id}
      inicial={{ ...data, documento: formatarDocumento(data.documento) }}
      fechar={fechar}
    />
  ) : null
}
