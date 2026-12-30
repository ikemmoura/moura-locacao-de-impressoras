import { celulaVazia, type Celula } from './celula'
import type { LinhaLida } from './linhas'

const MAX_EXIBIDAS = 200

const mostrar = (v: Celula) =>
  v instanceof Date ? v.toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : String(v)
const resumir = (celulas: Celula[]) =>
  celulas
    .filter((c) => !celulaVazia(c))
    .slice(0, 4)
    .map(mostrar)
    .join(' · ')

export function LinhasComErro({ linhas }: { linhas: LinhaLida[] }) {
  return (
    <>
      <div className="mt-3 max-h-72 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-suave">
            <tr>
              <th className="py-1 pr-4 font-medium">Linha</th>
              <th className="py-1 pr-4 font-medium">Conteúdo</th>
              <th className="py-1 font-medium">Problema</th>
            </tr>
          </thead>
          <tbody>
            {linhas.slice(0, MAX_EXIBIDAS).map((l) => (
              <tr key={l.numero} className="border-t border-linha">
                <td className="py-2 pr-4 tabular-nums">{l.numero}</td>
                <td className="max-w-72 truncate py-2 pr-4">{resumir(l.celulas)}</td>
                <td className="py-2 text-erro">{l.erro}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-suave">
        Corrija na planilha e importe de novo: quem já entrou não será duplicado.
      </p>
    </>
  )
}
