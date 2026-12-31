import { totalDaVenda, type Venda } from '../../../../shared/dominio/venda'
import { linhasDosItens, TabelaDeValores } from '../../compartilhado/TabelaDeValores'

export function ValoresDaVenda({ venda }: { venda: Pick<Venda, 'itens' | 'descontoCentavos'> }) {
  const desconto = { nome: 'Desconto', valorCentavos: -venda.descontoCentavos }
  return (
    <TabelaDeValores
      linhas={[...linhasDosItens(venda.itens), ...(venda.descontoCentavos ? [desconto] : [])]}
      totalCentavos={totalDaVenda(venda)}
    />
  )
}
