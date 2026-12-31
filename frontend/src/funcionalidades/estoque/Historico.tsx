import { useMutation, useQueryClient } from '@tanstack/react-query'
import { formatarData } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { NOME_MOVIMENTO, type MovimentoDetalhado } from '../../../../shared/dominio/estoque'
import { api } from '../../compartilhado/api'
import { Aviso, Botao, Paginacao } from '../../compartilhado/ui'
import { useLista } from '../../compartilhado/useLista'

export function Historico({ produtoId }: { produtoId: string }) {
  const { data, error, filtrar } = useLista<MovimentoDetalhado>(`estoque/${produtoId}/movimentos`)
  const cache = useQueryClient()
  const devolver = useMutation({
    mutationFn: (id: string) => api(`/estoque/movimentos/${id}/devolucao`, 'POST', {}),
    onSuccess: () => cache.invalidateQueries(),
  })
  const erro = error ?? devolver.error
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <h2 className="font-semibold">Movimentos</h2>
      {erro && <Aviso>{erro.message}</Aviso>}
      {data?.itens.length === 0 && (
        <p className="mt-2 text-suave">Nenhum ainda. Registre uma compra ou conte o que já existe.</p>
      )}
      <ul className="mt-2 divide-y divide-linha">
        {data?.itens.map((m) => (
          <Linha
            key={m.id}
            movimento={m}
            devolver={() => devolver.mutate(m.id)}
            ocupado={devolver.isPending}
          />
        ))}
      </ul>
      {data && data.itens.length > 0 && <Paginacao {...data} mudar={(p) => filtrar('pagina', String(p))} />}
    </section>
  )
}

type PropsLinha = { movimento: MovimentoDetalhado; devolver: () => void; ocupado: boolean }

function Linha({ movimento: m, devolver, ocupado }: PropsLinha) {
  const detalhes = [
    formatarData(m.data),
    m.impressora,
    m.manutencaoNumero && `chamado ${m.manutencaoNumero}`,
    m.observacao,
  ].filter(Boolean)
  // Peça de chamado volta pela tela do chamado.
  const podeDevolver = m.tipo === 'saida' && !m.devolvido && !m.manutencaoId
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
      <div className="min-w-0 flex-1">
        <span className="font-medium">{NOME_MOVIMENTO[m.tipo]}</span>
        {m.devolvido && <span className="text-suave">, devolvida</span>}
        <span className="block text-sm text-suave">{detalhes.join(', ')}</span>
      </div>
      {podeDevolver && (
        <Botao variante="discreto" disabled={ocupado} onClick={devolver}>
          Devolver
        </Botao>
      )}
      <div className="text-right tabular-nums">
        <span className="font-semibold">
          {m.quantidade.toLocaleString('pt-BR', { signDisplay: 'always' })}
        </span>
        <span className="block text-sm text-suave">{formatarReais(m.custoCentavos)} cada</span>
      </div>
    </li>
  )
}
