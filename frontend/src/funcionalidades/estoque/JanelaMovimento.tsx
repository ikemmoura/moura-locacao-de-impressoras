import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { NOME_MOVIMENTO, type Produto } from '../../../../shared/dominio/estoque'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario } from '../../compartilhado/ui'

export type TipoDeJanela = 'entrada' | 'saida'
const PERGUNTA: Record<TipoDeJanela, string> = {
  entrada: 'Quantas entraram?',
  saida: 'Quantas saíram?',
}

type Props = { tipo: TipoDeJanela; produto: Produto; fechar: () => void }

export function JanelaMovimento({ tipo, produto, fechar }: Props) {
  const cache = useQueryClient()
  // Quase sempre sai uma por vez; o que entra varia a cada compra.
  const [quantidade, setQuantidade] = useState(tipo === 'saida' ? '1' : '')

  async function salvar() {
    await api(`/estoque/${produto.id}/movimentos`, 'POST', {
      tipo,
      quantidade: lerCampo(quantidade, lerInteiro, 'quantidade', 'Informe a quantidade, só com números'),
    })
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo={`${NOME_MOVIMENTO[tipo]}: ${produto.nome}`} fechar={fechar} salvar={salvar}>
      <Campo
        rotulo={PERGUNTA[tipo]}
        nome="quantidade"
        largura="max-w-48"
        inputMode="numeric"
        autoFocus
        dica={`Agora há ${produto.saldo.toLocaleString('pt-BR')}`}
        value={quantidade}
        mudar={setQuantidade}
      />
    </JanelaFormulario>
  )
}
