import { useState } from 'react'
import { hojeNoBrasil } from '../../../shared/dominio/data'
import { centavosParaTexto, lerCentavos } from '../../../shared/dominio/dinheiro'
import { FORMAS_PAGAMENTO, NOME_FORMA, type Pagamento } from '../../../shared/dominio/pagamento'
import { lerCampo } from './numeros'
import { Campo, Selecao } from './ui'

type PagamentoDigitado = Omit<Pagamento, 'valorCentavos'> & { valor: string }

/** `valorCentavos` já vem preenchido; null obriga a digitar. */
export function usePagamento(valorCentavos: number | null) {
  const [digitado, setDigitado] = useState<PagamentoDigitado>({
    data: hojeNoBrasil(),
    valor: centavosParaTexto(valorCentavos),
    forma: 'pix',
  })
  const ler = (): Pagamento => ({
    data: digitado.data,
    forma: digitado.forma,
    valorCentavos: lerCampo(digitado.valor, lerCentavos, 'valorCentavos', 'Valor inválido. Exemplo: 300,00'),
  })
  return { digitado, mudar: setDigitado, ler }
}

/** `verbo`: "Recebido" ou "Pago". */
export function CamposDePagamento({
  verbo,
  digitado,
  mudar,
}: {
  verbo: string
  digitado: PagamentoDigitado
  mudar: (p: PagamentoDigitado) => void
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Campo
        rotulo={`${verbo} em`}
        nome="data"
        type="date"
        value={digitado.data}
        mudar={(data) => mudar({ ...digitado, data })}
      />
      <Campo
        rotulo={`Valor ${verbo.toLowerCase()} (R$)`}
        nome="valorCentavos"
        inputMode="decimal"
        value={digitado.valor}
        mudar={(valor) => mudar({ ...digitado, valor })}
      />
      <Selecao
        rotulo="Forma"
        nome="forma"
        valor={digitado.forma}
        opcoes={FORMAS_PAGAMENTO.map((f) => [f, NOME_FORMA[f]] as const)}
        mudar={(forma) => mudar({ ...digitado, forma })}
      />
    </div>
  )
}
