import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { totalDaOrdem, valorDaPeca, type Ordem } from '../../../../shared/dominio/ordem'

type Props = { ordem: Pick<Ordem, 'pecas' | 'maoDeObraCentavos'> }

/** Mão de obra, peças e total: igual na tela e no papel. */
export function ValoresDaOrdem({ ordem }: Props) {
  return (
    <table className="w-full tabular-nums">
      <tbody>
        <Linha nome="Mão de obra" valor={ordem.maoDeObraCentavos} />
        {ordem.pecas.map((p, i) => (
          <Linha
            key={i}
            nome={p.descricao}
            detalhe={`${p.quantidade} x ${formatarReais(p.valorCentavos)}`}
            valor={valorDaPeca(p)}
          />
        ))}
      </tbody>
      <tfoot>
        <tr className="text-lg font-semibold">
          <th scope="row" className="pt-2 text-left">
            Total
          </th>
          <td className="pt-2 text-right">{formatarReais(totalDaOrdem(ordem))}</td>
        </tr>
      </tfoot>
    </table>
  )
}

function Linha({ nome, detalhe, valor }: { nome: string; detalhe?: string; valor: number }) {
  return (
    <tr className="border-b border-linha">
      <th scope="row" className="py-2 pr-4 text-left font-normal">
        {nome}
        {detalhe && <span className="block text-sm text-suave">{detalhe}</span>}
      </th>
      <td className="py-2 text-right whitespace-nowrap">{formatarReais(valor)}</td>
    </tr>
  )
}
