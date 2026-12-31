import { formatarData } from '../../../../shared/dominio/data'
import { NOME_FORMA } from '../../../../shared/dominio/pagamento'
import type { VendaDetalhada } from '../../../../shared/dominio/venda'
import { Bloco, ClienteNaFolha, FolhaImpressa } from '../../compartilhado/FolhaImpressa'
import { ParcelasDaVenda } from './ParcelasDaVenda'
import { ValoresDaVenda } from './ValoresDaVenda'

export function FolhaDaVenda({ venda }: { venda: VendaDetalhada }) {
  const { cliente, cobrancas } = venda
  const [primeira] = cobrancas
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
      {primeira && (
        <Bloco titulo="Pagamento">
          {primeira.parcelas > 1 ? (
            <ParcelasDaVenda cobrancas={cobrancas} />
          ) : (
            <p>
              {primeira.pagamento
                ? `Pago em ${formatarData(primeira.pagamento.data)}, por ${NOME_FORMA[primeira.pagamento.forma]}.`
                : `A pagar até ${formatarData(primeira.vencimento)}.`}
            </p>
          )}
        </Bloco>
      )}
      <p className="mt-6 text-sm">Este comprovante não é nota fiscal.</p>
    </FolhaImpressa>
  )
}
