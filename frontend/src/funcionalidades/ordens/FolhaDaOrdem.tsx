import type { ReactNode } from 'react'
import { descreverEndereco } from '../../../../shared/dominio/cliente'
import { formatarData } from '../../../../shared/dominio/data'
import { formatarDocumento } from '../../../../shared/dominio/documento'
import { totalDaOrdem, type OrdemDetalhada } from '../../../../shared/dominio/ordem'
import { FolhaImpressa } from '../../compartilhado/FolhaImpressa'
import { ValoresDaOrdem } from './ValoresDaOrdem'

/** Serve na chegada, com espaço para preencher à mão, e na entrega, já com o serviço e os valores. */
export function FolhaDaOrdem({ ordem }: { ordem: OrdemDetalhada }) {
  const { cliente } = ordem
  const endereco = cliente.enderecos[0]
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
      <Bloco titulo="Cliente">
        <p className="font-semibold">{cliente.nome}</p>
        {cliente.documento && <p>CPF/CNPJ: {formatarDocumento(cliente.documento)}</p>}
        {cliente.telefone && <p>Telefone: {cliente.telefone}</p>}
        {endereco && <p>{descreverEndereco(endereco)}</p>}
      </Bloco>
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
    </FolhaImpressa>
  )
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="mb-1 border-b border-linha font-semibold text-marca">{titulo}</h3>
      {children}
    </section>
  )
}
