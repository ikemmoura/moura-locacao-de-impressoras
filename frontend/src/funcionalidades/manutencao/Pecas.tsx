import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import type { Produto } from '../../../../shared/dominio/estoque'
import type { ManutencaoDetalhada } from '../../../../shared/dominio/manutencao'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Aviso, Botao, Campo, EscolhaComBusca, JanelaFormulario } from '../../compartilhado/ui'

export function Pecas({ chamado }: { chamado: ManutencaoDetalhada }) {
  const [usando, setUsando] = useState(false)
  const cache = useQueryClient()
  const devolver = useMutation({
    mutationFn: (movimento: string) =>
      api(`/manutencoes/${chamado.id}/pecas/${movimento}/devolucao`, 'POST', {}),
    onSuccess: () => cache.invalidateQueries(),
  })
  const aberto = chamado.status === 'aberta'
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <div className="flex min-h-10 items-center justify-between">
        <h2 className="font-semibold">Peças usadas</h2>
        {aberto && (
          <Botao variante="secundario" onClick={() => setUsando(true)}>
            Usar peça
          </Botao>
        )}
      </div>
      {devolver.error && <Aviso>{devolver.error.message}</Aviso>}
      {chamado.pecas.length === 0 && <p className="mt-2 text-suave">Nenhuma.</p>}
      <ul className="mt-2 divide-y divide-linha">
        {chamado.pecas.map((p) => (
          <li key={p.movimentoId} className="flex items-center gap-4 py-2">
            <span className="min-w-0 flex-1">
              {p.quantidade} × {p.produto}
            </span>
            {aberto && (
              <Botao
                variante="discreto"
                aria-label={`Devolver ${p.produto}`}
                disabled={devolver.isPending}
                onClick={() => devolver.mutate(p.movimentoId)}
              >
                Devolver
              </Botao>
            )}
            <span className="tabular-nums">{formatarReais(p.quantidade * p.custoCentavos)}</span>
          </li>
        ))}
      </ul>
      {usando && <UsarPeca chamadoId={chamado.id} fechar={() => setUsando(false)} />}
    </section>
  )
}

const descreverProduto = (p: Produto) => `${p.nome}, saldo ${p.saldo}`

function UsarPeca({ chamadoId, fechar }: { chamadoId: string; fechar: () => void }) {
  const cache = useQueryClient()
  const [produto, setProduto] = useState<Produto>()
  const [quantidade, setQuantidade] = useState('1')

  async function salvar() {
    await api(`/manutencoes/${chamadoId}/pecas`, 'POST', {
      produtoId: produto?.id ?? '',
      quantidade: lerCampo(quantidade, lerInteiro, 'quantidade', 'Informe a quantidade, só com números'),
    })
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo="Usar peça" textoSalvar="Tirar do estoque" fechar={fechar} salvar={salvar}>
      <div className="grid gap-4">
        <EscolhaComBusca
          rotulo="Peça ou produto"
          nome="produtoId"
          rota="/estoque"
          descrever={descreverProduto}
          escolhido={produto}
          escolher={setProduto}
        />
        <Campo
          rotulo="Quantidade"
          nome="quantidade"
          inputMode="numeric"
          value={quantidade}
          mudar={setQuantidade}
        />
      </div>
    </JanelaFormulario>
  )
}
