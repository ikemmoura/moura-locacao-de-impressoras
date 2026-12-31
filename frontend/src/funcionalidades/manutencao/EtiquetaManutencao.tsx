import { NOME_STATUS_MANUTENCAO, type StatusManutencao } from '../../../../shared/dominio/manutencao'

const COR: Record<StatusManutencao, string> = {
  aberta: 'bg-seta',
  concluida: 'bg-fita-verde',
  cancelada: 'bg-slate-400',
}

export function EtiquetaManutencao({ valor }: { valor: StatusManutencao }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={`size-2 rounded-full ${COR[valor]}`} />
      {NOME_STATUS_MANUTENCAO[valor]}
    </span>
  )
}
