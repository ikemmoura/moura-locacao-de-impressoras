import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { lerCentavos } from '../../../../shared/dominio/dinheiro'
import type { Produto } from '../../../../shared/dominio/estoque'
import { descreverImpressora, type Impressora } from '../../../../shared/dominio/impressora'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, EscolhaComBusca, JanelaFormulario } from '../../compartilhado/ui'

const MOVIMENTOS = {
  compra: { titulo: 'Registrar compra', rota: 'compras', campo: 'quantidade', rotulo: 'Quantidade comprada' },
  saida: { titulo: 'Registrar saída', rota: 'saidas', campo: 'quantidade', rotulo: 'Quantidade retirada' },
  contagem: { titulo: 'Contar estoque', rota: 'contagens', campo: 'contado', rotulo: 'Quantidade contada' },
}
export type TipoDeJanela = keyof typeof MOVIMENTOS

type Props = { tipo: TipoDeJanela; produto: Produto; fechar: () => void }

export function JanelaMovimento({ tipo, produto, fechar }: Props) {
  const cache = useQueryClient()
  const { titulo, rota, campo, rotulo } = MOVIMENTOS[tipo]
  const [quantidade, setQuantidade] = useState('')
  const [custo, setCusto] = useState('')
  const [data, setData] = useState(hojeNoBrasil())
  const [impressora, setImpressora] = useState<Impressora>()
  const [observacao, setObservacao] = useState('')

  async function salvar() {
    await api(`/estoque/${produto.id}/${rota}`, 'POST', {
      [campo]: lerCampo(quantidade, lerInteiro, campo, 'Informe a quantidade, só com números'),
      ...(tipo === 'compra' && {
        custoCentavos: lerCampo(custo, lerCentavos, 'custoCentavos', 'Custo inválido. Exemplo: 120,00'),
      }),
      ...(tipo === 'saida' && { impressoraId: impressora?.id ?? null }),
      data,
      observacao,
    })
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo={titulo} fechar={fechar} salvar={salvar}>
      <p className="mb-4">
        {produto.nome}, saldo de <strong>{produto.saldo.toLocaleString('pt-BR')}</strong>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          rotulo={rotulo}
          nome={campo}
          inputMode="numeric"
          dica={tipo === 'contagem' ? 'O total que está na prateleira agora' : undefined}
          value={quantidade}
          mudar={setQuantidade}
        />
        {tipo === 'compra' && (
          <Campo
            rotulo="Custo de cada unidade (R$)"
            nome="custoCentavos"
            inputMode="decimal"
            value={custo}
            mudar={setCusto}
          />
        )}
        <Campo rotulo="Data" nome="data" type="date" value={data} mudar={setData} />
        <Campo rotulo="Observação" nome="observacao" value={observacao} mudar={setObservacao} />
        {tipo === 'saida' && (
          <div className="sm:col-span-2">
            <EscolhaComBusca
              rotulo="Para qual impressora (opcional)"
              nome="impressoraId"
              rota="/impressoras"
              seNaoAchar="Informe o número de série dela em Impressoras, na página do modelo."
              descrever={descreverImpressora}
              escolhido={impressora}
              escolher={setImpressora}
            />
          </div>
        )}
      </div>
    </JanelaFormulario>
  )
}
