import { Link } from 'react-router'
import type { CobrancaDoDocumento } from '../../../shared/dominio/cobranca'
import { formatarData } from '../../../shared/dominio/data'
import { NOME_FORMA, type Pagamento } from '../../../shared/dominio/pagamento'
import { Bloco } from './FolhaImpressa'
import { Parcelas } from './Parcelas'

// O pagamento de uma ordem de serviço ou venda, em uma ou mais parcelas.

const dataEForma = ({ data, forma }: Pagamento) => `${formatarData(data)}, por ${NOME_FORMA[forma]}`

type Props = { cobrancas: CobrancaDoDocumento[]; clienteNome: string }

/** O que já foi recebido, o que falta e onde receber. */
export function SituacaoDoPagamento({ cobrancas, clienteNome }: Props) {
  const [primeira] = cobrancas
  if (!primeira) return null
  const verEmCobrancas = (
    <Link to={`/cobrancas/todas?q=${encodeURIComponent(clienteNome)}`} className="text-marca underline">
      Ver em Cobranças
    </Link>
  )
  if (primeira.parcelas === 1)
    return (
      <p className="mt-3">
        {primeira.pagamento
          ? `Recebido em ${dataEForma(primeira.pagamento)}.`
          : `A receber, vence em ${formatarData(primeira.vencimento)}.`}{' '}
        {verEmCobrancas}
      </p>
    )
  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">Parcelas</h2>
        {verEmCobrancas}
      </div>
      <Parcelas cobrancas={cobrancas} />
    </section>
  )
}

export function PagamentoNaFolha({ cobrancas }: Pick<Props, 'cobrancas'>) {
  const [primeira] = cobrancas
  if (!primeira) return null
  const { pagamento, vencimento, parcelas } = primeira
  return (
    <Bloco titulo="Pagamento">
      {parcelas > 1 ? (
        <Parcelas cobrancas={cobrancas} />
      ) : (
        <p>{pagamento ? `Pago em ${dataEForma(pagamento)}.` : `A pagar até ${formatarData(vencimento)}.`}</p>
      )}
    </Bloco>
  )
}
