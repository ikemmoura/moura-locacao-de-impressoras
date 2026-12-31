import { formatarReais } from '../../../shared/dominio/dinheiro'
import { valorDoItem, type Item } from '../../../shared/dominio/item'

type Linha = { nome: string; detalhe?: string; valorCentavos: number }

export const linhasDosItens = (itens: Item[]): Linha[] =>
  itens.map((i) => ({
    nome: i.descricao,
    detalhe: `${i.quantidade} x ${formatarReais(i.valorCentavos)}`,
    valorCentavos: valorDoItem(i),
  }))

/** Os valores e o total de uma ordem de serviço ou venda: igual na tela e no papel. */
export function TabelaDeValores({ linhas, totalCentavos }: { linhas: Linha[]; totalCentavos: number }) {
  return (
    <table className="w-full tabular-nums">
      <tbody>
        {linhas.map(({ nome, detalhe, valorCentavos }, i) => (
          <tr key={i} className="border-b border-linha">
            <th scope="row" className="py-2 pr-4 text-left font-normal">
              {nome}
              {detalhe && <span className="block text-sm text-suave">{detalhe}</span>}
            </th>
            <td className="py-2 text-right whitespace-nowrap">{formatarReais(valorCentavos)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="text-lg font-semibold">
          <th scope="row" className="pt-2 text-left">
            Total
          </th>
          <td className="pt-2 text-right">{formatarReais(totalCentavos)}</td>
        </tr>
      </tfoot>
    </table>
  )
}
