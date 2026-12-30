import { Link } from 'react-router'
import { formatarReais } from '../../../../shared/dominio/dinheiro'

export type Total = { nome: string; situacao: string; centavos: number; alerta?: boolean }

/** Faixa de valores; cada um leva à lista correspondente. */
export function Totais({ titulo, rota, totais }: { titulo: string; rota: string; totais: Total[] }) {
  return (
    <section aria-label={titulo} className="mb-5">
      <h2 className="mb-2 font-semibold">{titulo}</h2>
      <div className="grid divide-y divide-linha rounded-lg border border-linha bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {totais.map((t) => (
          <Link
            key={t.nome}
            to={`${rota}?situacao=${t.situacao}`}
            className="flex items-baseline justify-between px-5 py-3 hover:bg-marca-clara sm:block sm:py-4"
          >
            <span className="text-suave">{t.nome}</span>
            <span
              className={`block text-xl font-semibold tabular-nums sm:text-2xl ${t.alerta && t.centavos ? 'text-erro' : ''}`}
            >
              {formatarReais(t.centavos)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
