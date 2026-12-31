import { totalDaOrdem, type Ordem } from '../../../../shared/dominio/ordem'
import { linhasDosItens, TabelaDeValores } from '../../compartilhado/TabelaDeValores'

export function ValoresDaOrdem({ ordem }: { ordem: Pick<Ordem, 'pecas' | 'maoDeObraCentavos'> }) {
  const maoDeObra = { nome: 'Mão de obra', valorCentavos: ordem.maoDeObraCentavos }
  return (
    <TabelaDeValores
      linhas={[maoDeObra, ...linhasDosItens(ordem.pecas)]}
      totalCentavos={totalDaOrdem(ordem)}
    />
  )
}
