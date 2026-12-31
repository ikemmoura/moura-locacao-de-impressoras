import { formatarData } from '../../../../shared/dominio/data'
import { NOME_FORMA } from '../../../../shared/dominio/pagamento'
import type { VendaDetalhada } from '../../../../shared/dominio/venda'
import { Bloco, ClienteNaFolha, FolhaImpressa } from '../../compartilhado/FolhaImpressa'
import { ValoresDaVenda } from './ValoresDaVenda'

export function FolhaDaVenda({ venda }: { venda: VendaDetalhada }) {
  const { cliente, cobranca } = venda
  return (
    <FolhaImpressa
      titulo={`Comprovante de venda ${venda.numero}`}
      subtitulo={formatarData(venda.data)}
      assinaturas={['Assinatura do cliente']}
    >
      {venda.canceladaEm && <p className="mt-4 text-lg font-semibold">Venda cancelada</p>}
      {cliente && <ClienteNaFolha cliente={cliente} />}
      <Bloco titulo="Produtos">
        <ValoresDaVenda venda={venda} />
      </Bloco>
      {cobranca && (
        <Bloco titulo="Pagamento">
          <p>
            {cobranca.pagamento
              ? `Pago em ${formatarData(cobranca.pagamento.data)}, por ${NOME_FORMA[cobranca.pagamento.forma]}.`
              : `A pagar até ${formatarData(cobranca.vencimento)}.`}
          </p>
        </Bloco>
      )}
      <p className="mt-6 text-sm">Este comprovante não é nota fiscal.</p>
    </FolhaImpressa>
  )
}
