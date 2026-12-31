import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { totalDaOrdem, type OrdemDetalhada } from '../../../../shared/dominio/ordem'
import { api } from '../../compartilhado/api'
import { CamposDePagamento, usePagamento } from '../../compartilhado/CamposDePagamento'
import { usePode } from '../../compartilhado/sessao'
import { Campo, JanelaFormulario, Selecao } from '../../compartilhado/ui'

type Props = { ordem: OrdemDetalhada; fechar: () => void }

function JanelaDeAcao(p: {
  titulo: string
  botao: string
  fechar: () => void
  enviar: () => Promise<unknown>
  children: ReactNode
}) {
  const cache = useQueryClient()
  async function salvar() {
    await p.enviar()
    void cache.invalidateQueries()
    p.fechar()
  }
  return (
    <JanelaFormulario
      titulo={p.titulo}
      textoSalvar={p.botao}
      textoFechar="Fechar"
      fechar={p.fechar}
      salvar={salvar}
    >
      {p.children}
    </JanelaFormulario>
  )
}

/** Pago na hora ou a receber. Quem não cuida das cobranças só informa o vencimento. */
export function EntregarOrdem({ ordem, fechar }: Props) {
  const podeReceber = usePode('cobrancas')
  const total = totalDaOrdem(ordem)
  const [quando, setQuando] = useState<'agora' | 'depois'>(podeReceber ? 'agora' : 'depois')
  const [vencimento, setVencimento] = useState(hojeNoBrasil())
  const pagamento = usePagamento(total)
  function lerEntrega() {
    if (!total) return {}
    return quando === 'agora' ? { pagamento: pagamento.ler() } : { vencimento }
  }
  const enviar = async () => api(`/ordens/${ordem.id}/entrega`, 'POST', lerEntrega())
  return (
    <JanelaDeAcao titulo="Entregar ao cliente" botao="Entregar" fechar={fechar} enviar={enviar}>
      {total ? (
        <div className="grid gap-4">
          <p className="flex justify-between text-lg font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatarReais(total)}</span>
          </p>
          {podeReceber && (
            <Selecao
              rotulo="Pagamento"
              valor={quando}
              opcoes={[
                ['agora', 'Pago agora'],
                ['depois', 'Vai pagar depois'],
              ]}
              mudar={setQuando}
            />
          )}
          {quando === 'agora' ? (
            <CamposDePagamento verbo="Recebido" {...pagamento} />
          ) : (
            <Campo
              rotulo="Vencimento"
              nome="vencimento"
              type="date"
              dica="O valor fica a receber em Cobranças"
              value={vencimento}
              mudar={setVencimento}
            />
          )}
        </div>
      ) : (
        <p>Esta ordem não tem valor a cobrar.</p>
      )}
    </JanelaDeAcao>
  )
}

export function CancelarOrdem({ ordem, fechar }: Props) {
  const enviar = () => api(`/ordens/${ordem.id}/cancelamento`, 'POST', {})
  return (
    <JanelaDeAcao titulo="Cancelar ordem de serviço" botao="Cancelar ordem" fechar={fechar} enviar={enviar}>
      <p>
        {ordem.pecas.length > 0 && 'As peças usadas voltam para o estoque. '}
        Depois de cancelada, a ordem não pode mais ser alterada.
      </p>
    </JanelaDeAcao>
  )
}

export function ReabrirOrdem({ ordem, fechar }: Props) {
  const enviar = () => api(`/ordens/${ordem.id}/reabertura`, 'POST', {})
  return (
    <JanelaDeAcao titulo="Reabrir ordem de serviço" botao="Reabrir" fechar={fechar} enviar={enviar}>
      <p>
        A ordem volta para Pronta e pode ser alterada.
        {ordem.cobranca && ' O valor a receber é cancelado e será gerado de novo na entrega.'}
      </p>
    </JanelaDeAcao>
  )
}
