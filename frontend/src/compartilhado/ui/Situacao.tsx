import type { Situacao } from '../../../../shared/dominio/pagamento'

const COR: Record<Situacao, string> = {
  aberta: 'bg-seta',
  atrasada: 'bg-erro',
  paga: 'bg-fita-verde',
  cancelada: 'bg-slate-400',
}

export function EtiquetaSituacao({ valor, nomes }: { valor: Situacao; nomes: Record<Situacao, string> }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={`size-2 rounded-full ${COR[valor]}`} />
      {nomes[valor]}
    </span>
  )
}
