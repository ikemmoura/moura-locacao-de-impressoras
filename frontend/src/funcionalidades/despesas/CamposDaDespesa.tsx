import { useState } from 'react'
import { CATEGORIAS_DESPESA, NOME_CATEGORIA, type DadosConta } from '../../../../shared/dominio/despesa'
import { centavosParaTexto, lerCentavos } from '../../../../shared/dominio/dinheiro'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, Selecao } from '../../compartilhado/ui'

type Identificacao = Omit<DadosConta, 'vencimento'>
type IdentificacaoDigitada = Record<'descricao' | 'fornecedor' | 'valor' | 'observacoes', string> &
  Pick<Identificacao, 'categoria'>

export const OPCOES_CATEGORIA = CATEGORIAS_DESPESA.map((c) => [c, NOME_CATEGORIA[c]] as const)

/** Campos comuns à conta e à despesa fixa. */
export function useIdentificacao(inicial?: Identificacao) {
  const [digitado, mudar] = useState<IdentificacaoDigitada>({
    descricao: inicial?.descricao ?? '',
    categoria: inicial?.categoria ?? 'outras',
    fornecedor: inicial?.fornecedor ?? '',
    valor: centavosParaTexto(inicial?.valorCentavos),
    observacoes: inicial?.observacoes ?? '',
  })
  const ler = () => {
    const { valor, ...campos } = digitado
    const valorCentavos = lerCampo(valor, lerCentavos, 'valorCentavos', 'Valor inválido. Exemplo: 300,00')
    return { ...campos, valorCentavos }
  }
  return { digitado, mudar, ler }
}

export function CamposDaDespesa({
  digitado,
  mudar,
  rotuloValor = 'Valor (R$)',
}: {
  digitado: IdentificacaoDigitada
  mudar: (d: IdentificacaoDigitada) => void
  rotuloValor?: string
}) {
  return (
    <>
      <Campo
        rotulo="Descrição"
        nome="descricao"
        value={digitado.descricao}
        mudar={(descricao) => mudar({ ...digitado, descricao })}
      />
      <Selecao
        rotulo="Categoria"
        nome="categoria"
        valor={digitado.categoria}
        opcoes={OPCOES_CATEGORIA}
        mudar={(categoria) => mudar({ ...digitado, categoria })}
      />
      <Campo
        rotulo="Fornecedor"
        nome="fornecedor"
        dica="Opcional"
        value={digitado.fornecedor}
        mudar={(fornecedor) => mudar({ ...digitado, fornecedor })}
      />
      <Campo
        rotulo={rotuloValor}
        nome="valorCentavos"
        inputMode="decimal"
        value={digitado.valor}
        mudar={(valor) => mudar({ ...digitado, valor })}
      />
    </>
  )
}
