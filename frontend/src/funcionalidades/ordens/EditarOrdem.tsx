import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { centavosParaTexto, formatarReais, lerCentavos } from '../../../../shared/dominio/dinheiro'
import type { OrdemDetalhada } from '../../../../shared/dominio/ordem'
import { api } from '../../compartilhado/api'
import { editarItem, lerItem, lerValor, totalDigitado } from '../../compartilhado/itemDigitado'
import { ItensDoEstoque } from '../../compartilhado/ItensDoEstoque'
import { lerLista, nomearItem } from '../../compartilhado/listaDigitada'
import { Campo, JanelaFormulario, MaisOpcoes, Texto } from '../../compartilhado/ui'
import { CamposDaRecepcao, lerRecepcaoSalva } from './CamposDaRecepcao'

/** O serviço primeiro; o que foi anotado na chegada fica recolhido. */
export function EditarOrdem({ ordem, fechar }: { ordem: OrdemDetalhada; fechar: () => void }) {
  const cache = useQueryClient()
  const [recepcao, setRecepcao] = useState(() => lerRecepcaoSalva(ordem))
  const [servico, setServico] = useState(ordem.servico ?? '')
  const [maoDeObra, setMaoDeObra] = useState(centavosParaTexto(ordem.maoDeObraCentavos || null))
  const [pecas, setPecas] = useState(() => ordem.pecas.map(editarItem))
  const total = (lerCentavos(maoDeObra) ?? 0) + totalDigitado(pecas)
  async function salvar() {
    try {
      await api(`/ordens/${ordem.id}`, 'PUT', {
        ...recepcao,
        servico,
        maoDeObraCentavos: lerValor(maoDeObra, 'maoDeObraCentavos'),
        pecas: lerLista('pecas', pecas, lerItem),
      })
    } catch (erro) {
      throw nomearItem('pecas', 'Peça', erro)
    }
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo={`Ordem de serviço ${ordem.numero}`} fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Texto
          rotulo="Serviço feito"
          nome="servico"
          largura="sm:col-span-2"
          value={servico}
          mudar={setServico}
        />
        <Campo
          rotulo="Mão de obra (R$)"
          nome="maoDeObraCentavos"
          inputMode="decimal"
          value={maoDeObra}
          mudar={setMaoDeObra}
        />
      </div>
      <div className="mt-6">
        <ItensDoEstoque
          titulo="Peças usadas"
          nome="Peça"
          lista="pecas"
          vazio="Nenhuma. As peças usadas saem do estoque ao salvar."
          itens={pecas}
          mudar={setPecas}
        />
      </div>
      <p className="mt-4 flex justify-between text-lg font-semibold">
        <span>Total</span>
        <output className="tabular-nums">{formatarReais(total)}</output>
      </p>
      <MaisOpcoes rotulo="Equipamento e defeito" campos={Object.keys(recepcao)}>
        <CamposDaRecepcao valor={recepcao} mudar={setRecepcao} />
      </MaisOpcoes>
    </JanelaFormulario>
  )
}
