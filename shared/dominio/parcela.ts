import { mesesDepois } from './data'

export const MAXIMO_DE_PARCELAS = 12

export type Parcela = { parcela: number; parcelas: number; valorCentavos: number; vencimento: string }

/** Parcelas mensais. Os centavos que sobram da divisão vão na primeira. */
export function parcelar(totalCentavos: number, parcelas: number, primeiroVencimento: string): Parcela[] {
  const valor = Math.floor(totalCentavos / parcelas)
  const sobra = totalCentavos - valor * parcelas
  return Array.from({ length: parcelas }, (_, i) => ({
    parcela: i + 1,
    parcelas,
    valorCentavos: i === 0 ? valor + sobra : valor,
    // Sempre a partir da primeira: do dia 31, passa por 28/02 e volta a 31/03.
    vencimento: mesesDepois(primeiroVencimento, i),
  }))
}

export const nomeDaParcela = ({ parcela, parcelas }: Pick<Parcela, 'parcela' | 'parcelas'>) =>
  `parcela ${parcela} de ${parcelas}`
