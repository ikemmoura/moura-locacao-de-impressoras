import { NOME_STATUS, type StatusImpressora } from '../../../../shared/dominio/impressora'

export const COR_STATUS: Record<StatusImpressora, string> = {
  disponivel: 'bg-fita-verde',
  locada: 'bg-marca',
  manutencao: 'bg-fita-laranja',
  baixada: 'bg-slate-400',
}
export function Status({ valor }: { valor: StatusImpressora }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={`size-2 rounded-full ${COR_STATUS[valor]}`} />
      {NOME_STATUS[valor]}
    </span>
  )
}
