import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { centavosParaTexto, lerCentavos } from '../../../../shared/dominio/dinheiro'
import {
  NOME_STATUS,
  STATUS_IMPRESSORA,
  type Impressora,
  type StatusImpressora,
} from '../../../../shared/dominio/impressora'
import { nomeDoModelo, type Modelo } from '../../../../shared/dominio/modelo'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { usePode } from '../../compartilhado/sessao'
import { Campo, JanelaFormulario, Selecao, Texto } from '../../compartilhado/ui'

type Props = { modelo: Modelo; impressora?: Impressora; fechar: () => void }

/** "Locada" é definido pelo contrato, não por aqui. */
const opcoesDeStatus = (atual: StatusImpressora) =>
  STATUS_IMPRESSORA.filter((s) => s !== 'locada' || atual === 'locada').map(
    (s) => [s, NOME_STATUS[s]] as const,
  )

/** Uma máquina do modelo, com número de série. */
export function FormularioImpressora({ modelo, impressora, fechar }: Props) {
  const cache = useQueryClient()
  const statusAtual = impressora?.status ?? 'disponivel'
  const [digitado, setDigitado] = useState({
    numeroSerie: impressora?.numeroSerie ?? '',
    patrimonio: impressora?.patrimonio ?? '',
    status: statusAtual,
    dataCompra: impressora?.dataCompra ?? '',
    valorCompra: centavosParaTexto(impressora?.valorCompraCentavos),
    observacoes: impressora?.observacoes ?? '',
  })
  const campo = (nome: Exclude<keyof typeof digitado, 'status'>) => ({
    nome,
    value: digitado[nome],
    mudar: (v: string) => setDigitado({ ...digitado, [nome]: v }),
  })

  async function salvar() {
    const { valorCompra, ...campos } = digitado
    const valorCompraCentavos = valorCompra.trim()
      ? lerCampo(valorCompra, lerCentavos, 'valorCompraCentavos', 'Valor inválido. Exemplo: 1.900,00')
      : null
    const dados = { ...campos, valorCompraCentavos }
    await (impressora
      ? api(`/impressoras/${impressora.id}`, 'PUT', dados)
      : api('/impressoras', 'POST', { ...dados, modeloId: modelo.id }))
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario
      titulo={nomeDoModelo(modelo)}
      podeSalvar={usePode('impressoras')}
      fechar={fechar}
      salvar={salvar}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Número de série" autoCapitalize="characters" {...campo('numeroSerie')} />
        <Campo rotulo="Patrimônio" dica="Código da sua etiqueta, se houver" {...campo('patrimonio')} />
        <Selecao
          rotulo="Status"
          nome="status"
          valor={digitado.status}
          opcoes={opcoesDeStatus(statusAtual)}
          mudar={(status) => setDigitado({ ...digitado, status })}
        />
        <Campo rotulo="Data da compra" type="date" {...campo('dataCompra')} />
        <Campo
          rotulo="Valor da compra (R$)"
          inputMode="decimal"
          {...campo('valorCompra')}
          nome="valorCompraCentavos"
        />
        <Texto rotulo="Observações" largura="sm:col-span-2" {...campo('observacoes')} />
      </div>
    </JanelaFormulario>
  )
}
