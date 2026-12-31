import type { DadosRecepcao } from '../../../../shared/dominio/ordem'
import { Campo, Texto } from '../../compartilhado/ui'

export type RecepcaoDigitada = Record<keyof DadosRecepcao, string>

export const lerRecepcaoSalva = (dados: DadosRecepcao): RecepcaoDigitada => ({
  equipamento: dados.equipamento,
  numeroSerie: dados.numeroSerie ?? '',
  defeito: dados.defeito,
  observacoes: dados.observacoes ?? '',
})
export const RECEPCAO_EM_BRANCO: RecepcaoDigitada = {
  equipamento: '',
  numeroSerie: '',
  defeito: '',
  observacoes: '',
}

type Props = { valor: RecepcaoDigitada; mudar: (valor: RecepcaoDigitada) => void }

/** O que se anota quando o equipamento chega. */
export function CamposDaRecepcao({ valor, mudar }: Props) {
  const campo = (nome: keyof RecepcaoDigitada) => ({
    nome,
    value: valor[nome],
    mudar: (v: string) => mudar({ ...valor, [nome]: v }),
  })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Equipamento" dica="Tipo, marca e modelo" {...campo('equipamento')} />
      <Campo rotulo="Número de série" dica="Opcional" {...campo('numeroSerie')} />
      <Texto rotulo="Defeito relatado" largura="sm:col-span-2" {...campo('defeito')} />
      <Texto
        rotulo="Observações"
        largura="sm:col-span-2"
        placeholder="Opcional: acessórios, estado do equipamento. Sai na folha impressa."
        {...campo('observacoes')}
      />
    </div>
  )
}
