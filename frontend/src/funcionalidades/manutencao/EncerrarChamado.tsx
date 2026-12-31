import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { centavosParaTexto, lerCentavos } from '../../../../shared/dominio/dinheiro'
import type { Destino, ManutencaoDetalhada } from '../../../../shared/dominio/manutencao'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario, Selecao, Texto } from '../../compartilhado/ui'

type Props = { chamado: ManutencaoDetalhada; fechar: () => void }

const OPCOES_DESTINO: readonly (readonly [Destino, string])[] = [
  ['disponivel', 'Disponível para locar'],
  ['baixada', 'Baixada, sem conserto'],
]

export function ConcluirChamado({ chamado, fechar }: Props) {
  const cache = useQueryClient()
  const [concluidaEm, setConcluidaEm] = useState(hojeNoBrasil())
  const [solucao, setSolucao] = useState(chamado.conclusao?.solucao ?? '')
  const [custo, setCusto] = useState(centavosParaTexto(chamado.conclusao?.custoServicoCentavos))
  const [destino, setDestino] = useState<Destino>('disponivel')

  async function salvar() {
    const custoServicoCentavos = custo.trim()
      ? lerCampo(custo, lerCentavos, 'custoServicoCentavos', 'Custo inválido. Exemplo: 150,00')
      : 0
    const dados = { concluidaEm, solucao, custoServicoCentavos, destino }
    await api(`/manutencoes/${chamado.id}/conclusao`, 'POST', dados)
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo="Concluir chamado" textoSalvar="Concluir" fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Texto
          rotulo="O que foi feito"
          nome="solucao"
          largura="sm:col-span-2"
          value={solucao}
          mudar={setSolucao}
        />
        <Campo
          rotulo="Concluído em"
          nome="concluidaEm"
          type="date"
          value={concluidaEm}
          mudar={setConcluidaEm}
        />
        <Campo
          rotulo="Custo do serviço (R$)"
          nome="custoServicoCentavos"
          inputMode="decimal"
          dica="Só mão de obra de fora ou frete. As peças já são somadas."
          value={custo}
          mudar={setCusto}
        />
        {chamado.statusImpressora === 'manutencao' && (
          <Selecao
            rotulo="A impressora fica"
            nome="destino"
            valor={destino}
            opcoes={OPCOES_DESTINO}
            mudar={setDestino}
          />
        )}
      </div>
    </JanelaFormulario>
  )
}

export function CancelarChamado({ chamado, fechar }: Props) {
  const cache = useQueryClient()
  const [motivo, setMotivo] = useState('')
  async function salvar() {
    await api(`/manutencoes/${chamado.id}/cancelamento`, 'POST', { motivo })
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario
      titulo="Cancelar chamado"
      textoSalvar="Cancelar chamado"
      textoFechar="Voltar"
      fechar={fechar}
      salvar={salvar}
    >
      <Campo rotulo="Motivo" nome="motivo" value={motivo} mudar={setMotivo} />
    </JanelaFormulario>
  )
}
