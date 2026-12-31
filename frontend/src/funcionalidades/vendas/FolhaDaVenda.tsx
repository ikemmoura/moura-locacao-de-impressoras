import { formatarData } from '../../../../shared/dominio/data'
import type { VendaDetalhada } from '../../../../shared/dominio/venda'
import { Bloco, ClienteNaFolha, FolhaImpressa } from '../../compartilhado/FolhaImpressa'
import { PagamentoNaFolha } from '../../compartilhado/Pagamento'
import { ValoresDaVenda } from './ValoresDaVenda'

export function FolhaDaVenda({ venda }: { venda: VendaDetalhada }) {
  const { cliente } = venda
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
      <PagamentoNaFolha cobrancas={venda.cobrancas} />
      <p className="mt-6 text-sm">Este comprovante não é nota fiscal.</p>
    </FolhaImpressa>
  )
}
