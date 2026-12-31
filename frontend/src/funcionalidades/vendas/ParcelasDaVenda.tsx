import { NOME_SITUACAO, type CobrancaDoDocumento } from '../../../../shared/dominio/cobranca'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { situacaoDe } from '../../../../shared/dominio/pagamento'

/** Cada parcela com o vencimento e a situação: igual na tela e no papel. */
export function ParcelasDaVenda({ cobrancas }: { cobrancas: CobrancaDoDocumento[] }) {
  return (
    <table className="w-full tabular-nums">
      <tbody>
        {cobrancas.map((c) => (
          <tr key={c.id} className="border-b border-linha">
            <th scope="row" className="py-2 pr-4 text-left font-normal">
              Parcela {c.parcela} de {c.parcelas}
              <span className="block text-sm text-suave">{descreverSituacao(c)}</span>
            </th>
            <td className="py-2 text-right whitespace-nowrap">{formatarReais(c.totalCentavos)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function descreverSituacao(c: CobrancaDoDocumento) {
  if (c.pagamento) return `Paga em ${formatarData(c.pagamento.data)}`
  return `${NOME_SITUACAO[situacaoDe(c, hojeNoBrasil())]}, vence em ${formatarData(c.vencimento)}`
}
