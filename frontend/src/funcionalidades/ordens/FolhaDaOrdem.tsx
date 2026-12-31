import { formatarData } from '../../../../shared/dominio/data'
import { totalDaOrdem, type OrdemDetalhada } from '../../../../shared/dominio/ordem'
import { Bloco, ClienteNaFolha, FolhaImpressa } from '../../compartilhado/FolhaImpressa'
import { PagamentoNaFolha } from '../../compartilhado/Pagamento'
import { ValoresDaOrdem } from './ValoresDaOrdem'

/** Serve na chegada, com espaço para preencher à mão, e na entrega, já com o serviço e os valores. */
export function FolhaDaOrdem({ ordem }: { ordem: OrdemDetalhada }) {
  const datas = [
    `Aberta em ${formatarData(ordem.abertaEm)}`,
    ordem.entregueEm && `entregue em ${formatarData(ordem.entregueEm)}`,
  ]
  return (
    <FolhaImpressa
      titulo={`Ordem de serviço ${ordem.numero}`}
      subtitulo={datas.filter(Boolean).join(', ')}
      assinaturas={['Assinatura do técnico', 'Assinatura do cliente']}
    >
      {ordem.status === 'cancelada' && <p className="mt-4 text-lg font-semibold">Ordem cancelada</p>}
      <ClienteNaFolha cliente={ordem.cliente} />
      <Bloco titulo="Equipamento">
        <p className="font-semibold">{ordem.equipamento}</p>
        {ordem.numeroSerie && <p>Número de série: {ordem.numeroSerie}</p>}
        {ordem.observacoes && <p className="whitespace-pre-wrap">{ordem.observacoes}</p>}
      </Bloco>
      <Bloco titulo="Defeito relatado">
        <p className="whitespace-pre-wrap">{ordem.defeito}</p>
      </Bloco>
      <Bloco titulo="Serviço feito">
        <p className={ordem.servico ? 'whitespace-pre-wrap' : 'h-28'}>{ordem.servico}</p>
      </Bloco>
      {totalDaOrdem(ordem) > 0 && (
        <Bloco titulo="Valores">
          <ValoresDaOrdem ordem={ordem} />
        </Bloco>
      )}
      <PagamentoNaFolha cobrancas={ordem.cobrancas} />
    </FolhaImpressa>
  )
}
