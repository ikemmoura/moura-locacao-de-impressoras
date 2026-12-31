import { somar, type ItemCobranca } from '../../../../shared/dominio/cobranca'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { agruparPorSetor } from '../../../../shared/dominio/setor'

/** Itens da cobrança, com o subtotal de cada setor quando houver setores. */
export function ItensDaCobranca({ itens }: { itens: ItemCobranca[] }) {
  const grupos = agruparPorSetor(itens)
  return (
    <div className="mt-4 border-b border-linha">
      {grupos.map(({ setor, itens }) => (
        <section key={setor ?? ''}>
          {grupos.some((g) => g.setor) && (
            <h3 className="flex justify-between gap-4 bg-fundo px-2 py-1 font-semibold">
              <span>{setor ?? 'Sem setor'}</span>
              <span className="tabular-nums">{formatarReais(somar(itens))}</span>
            </h3>
          )}
          <ul className="divide-y divide-linha border-t border-linha">
            {itens.map((item, i) => (
              <li key={i} className="flex justify-between gap-4 py-2">
                <span>{item.descricao}</span>
                <span className="whitespace-nowrap tabular-nums">{formatarReais(item.valorCentavos)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
