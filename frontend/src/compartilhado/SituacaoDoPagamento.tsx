import { Link } from 'react-router'
import type { CobrancaDoDocumento } from '../../../shared/dominio/cobranca'
import { formatarData } from '../../../shared/dominio/data'
import { NOME_FORMA } from '../../../shared/dominio/pagamento'

type Props = { cobranca: CobrancaDoDocumento; clienteNome: string }

/** Se o valor de uma ordem de serviço ou venda já foi recebido, e onde receber. */
export function SituacaoDoPagamento({ cobranca: { pagamento, vencimento }, clienteNome }: Props) {
  return (
    <p className="mt-3">
      {pagamento
        ? `Recebido em ${formatarData(pagamento.data)}, por ${NOME_FORMA[pagamento.forma]}.`
        : `A receber, vence em ${formatarData(vencimento)}.`}{' '}
      <VerEmCobrancas clienteNome={clienteNome} />
    </p>
  )
}

export function VerEmCobrancas({ clienteNome }: { clienteNome: string }) {
  return (
    <Link to={`/cobrancas/todas?q=${encodeURIComponent(clienteNome)}`} className="text-marca underline">
      Ver em Cobranças
    </Link>
  )
}
