import { Link } from 'react-router'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { descreverPrazo } from '../../../../shared/dominio/despesa'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { useAvisos } from '../../compartilhado/useAvisos'

const MAX_AVISOS = 6

export function Avisos() {
  const contas = useAvisos()
  const hoje = hojeNoBrasil()
  if (!contas.length) return null
  return (
    <section
      aria-label="Contas perto do vencimento"
      className="mb-5 rounded-lg border border-linha bg-white p-5"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">Contas para pagar</h2>
        <Link to="/despesas" className="text-marca underline">
          {contas.length > MAX_AVISOS ? `Ver todas as ${contas.length}` : 'Ver despesas'}
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-linha">
        {contas.slice(0, MAX_AVISOS).map((c) => (
          <li key={c.id} className="flex flex-wrap items-baseline gap-x-4 py-2">
            <span className="basis-full font-medium sm:flex-1 sm:basis-auto">{c.descricao}</span>
            <span className={c.vencimento < hoje ? 'font-semibold text-erro' : 'text-suave'}>
              {descreverPrazo(c.vencimento, hoje)}
            </span>
            <span className="ml-auto min-w-28 text-right tabular-nums">{formatarReais(c.valorCentavos)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
