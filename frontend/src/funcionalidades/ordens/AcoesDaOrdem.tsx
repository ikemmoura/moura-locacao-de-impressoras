import { useState } from 'react'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { totalDaOrdem, type OrdemDetalhada } from '../../../../shared/dominio/ordem'
import { api } from '../../compartilhado/api'
import { CamposDePagamento, usePagamento } from '../../compartilhado/CamposDePagamento'
import { CamposDoPrazo, type Prazo } from '../../compartilhado/CamposDoPrazo'
import { JanelaDeAcao } from '../../compartilhado/JanelaDeAcao'
import { Selecao } from '../../compartilhado/ui'

type Props = { ordem: OrdemDetalhada; fechar: () => void }

/** Pago na hora ou a receber, em uma ou mais parcelas. */
export function EntregarOrdem({ ordem, fechar }: Props) {
  const total = totalDaOrdem(ordem)
  const [quando, setQuando] = useState<'agora' | 'depois'>('agora')
  const [prazo, setPrazo] = useState<Prazo>({ vencimento: hojeNoBrasil(), parcelas: 1 })
  const pagamento = usePagamento(total)
  function lerEntrega() {
    if (!total) return {}
    return quando === 'agora' ? { pagamento: pagamento.ler() } : prazo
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
          <Selecao
            rotulo="Pagamento"
            valor={quando}
            opcoes={[
              ['agora', 'Pago agora'],
              ['depois', 'Vai pagar depois ou parcelado'],
            ]}
            mudar={setQuando}
          />
          {quando === 'agora' ? (
            <CamposDePagamento verbo="Recebido" {...pagamento} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <CamposDoPrazo prazo={prazo} mudar={setPrazo} totalCentavos={total} />
            </div>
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
        {ordem.cobrancas.length > 0 && ' O valor a receber é cancelado e será gerado de novo na entrega.'}
      </p>
    </JanelaDeAcao>
  )
}
