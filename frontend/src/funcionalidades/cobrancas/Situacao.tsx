import { NOME_SITUACAO, type SituacaoCobranca } from '../../../../shared/dominio/cobranca'

const COR: Record<SituacaoCobranca, string> = {
  aberta: 'bg-seta',
  atrasada: 'bg-erro',
  paga: 'bg-fita-verde',
  cancelada: 'bg-slate-400',
}

export function Situacao({ valor }: { valor: SituacaoCobranca }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={`size-2 rounded-full ${COR[valor]}`} />
      {NOME_SITUACAO[valor]}
    </span>
  )
}
