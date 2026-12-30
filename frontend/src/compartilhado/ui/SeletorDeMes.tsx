import { ChevronLeft, ChevronRight } from 'lucide-react'
import { primeiroDia, somarMeses } from '../../../../shared/dominio/data'
import { Botao } from './Botao'

const nomeDoMes = (competencia: string) =>
  new Date(primeiroDia(competencia)).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

export function SeletorDeMes({
  valor,
  mudar,
  ultimo,
}: {
  valor: string
  mudar: (v: string) => void
  ultimo: string
}) {
  return (
    <div className="flex items-center gap-1 rounded-md border border-linha bg-white">
      <Botao
        variante="discreto"
        className="!px-2"
        aria-label="Mês anterior"
        onClick={() => mudar(somarMeses(valor, -1))}
      >
        <ChevronLeft size={20} />
      </Botao>
      <span className="min-w-40 text-center font-semibold" aria-live="polite">
        {nomeDoMes(valor)}
      </span>
      <Botao
        variante="discreto"
        className="!px-2"
        aria-label="Próximo mês"
        disabled={valor >= ultimo}
        onClick={() => mudar(somarMeses(valor, 1))}
      >
        <ChevronRight size={20} />
      </Botao>
    </div>
  )
}
