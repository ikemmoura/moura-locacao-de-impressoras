import { centavosParaTexto, lerCentavos } from '../../../../shared/dominio/dinheiro'
import type { Impressora } from '../../../../shared/dominio/impressora'
import { lerCampo, lerContador } from '../../compartilhado/numeros'

type NumerosDaImpressora = Pick<Impressora, 'contadorPb' | 'contadorCor' | 'valorCompraCentavos'>
export type NumerosDigitados = Record<keyof NumerosDaImpressora, string>

export function numerosParaTexto(impressora?: NumerosDaImpressora): NumerosDigitados {
  return {
    contadorPb: String(impressora?.contadorPb ?? ''),
    contadorCor: String(impressora?.contadorCor ?? ''),
    valorCompraCentavos: centavosParaTexto(impressora?.valorCompraCentavos),
  }
}

export function lerNumeros(digitados: NumerosDigitados, colorida: boolean): NumerosDaImpressora {
  const valor = digitados.valorCompraCentavos.trim()
  return {
    contadorPb: lerContador(digitados.contadorPb, 'contadorPb'),
    contadorCor: colorida ? lerContador(digitados.contadorCor, 'contadorCor') : 0,
    valorCompraCentavos: valor
      ? lerCampo(valor, lerCentavos, 'valorCompraCentavos', 'Valor da compra inválido. Exemplo: 1.900,00')
      : null,
  }
}
