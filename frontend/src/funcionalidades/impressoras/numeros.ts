import { lerCentavos } from '../../../../shared/dominio/dinheiro'
import { lerInteiro } from '../../../../shared/dominio/numero'
import type { Impressora } from '../../../../shared/dominio/impressora'
import { ErroApi } from '../../compartilhado/api'

type NumerosDaImpressora = Pick<Impressora, 'contadorPb' | 'contadorCor' | 'valorCompraCentavos'>
export type NumerosDigitados = Record<keyof NumerosDaImpressora, string>

export function numerosParaTexto(impressora?: NumerosDaImpressora): NumerosDigitados {
  const centavos = impressora?.valorCompraCentavos
  return {
    contadorPb: String(impressora?.contadorPb ?? ''),
    contadorCor: String(impressora?.contadorCor ?? ''),
    valorCompraCentavos:
      centavos == null ? '' : (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
  }
}

export function lerNumeros(digitados: NumerosDigitados, colorida: boolean): NumerosDaImpressora {
  return {
    contadorPb: lerContador(digitados.contadorPb, 'contadorPb'),
    contadorCor: colorida ? lerContador(digitados.contadorCor, 'contadorCor') : 0,
    valorCompraCentavos: lerValor(digitados.valorCompraCentavos),
  }
}

function lerContador(texto: string, campo: string): number {
  if (!texto.trim()) return 0
  const contador = lerInteiro(texto)
  if (contador === null) throw new ErroApi('O contador deve ter só números', 400, campo)
  return contador
}

function lerValor(texto: string): number | null {
  if (!texto.trim()) return null
  const centavos = lerCentavos(texto)
  if (centavos === null)
    throw new ErroApi('Valor da compra inválido. Exemplo: 1.900,00', 400, 'valorCompraCentavos')
  return centavos
}
