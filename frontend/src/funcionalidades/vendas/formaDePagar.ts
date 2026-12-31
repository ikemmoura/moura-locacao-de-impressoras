import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { FORMAS_PAGAMENTO, NOME_FORMA, type FormaPagamento } from '../../../../shared/dominio/pagamento'
import type { Prazo } from '../../compartilhado/CamposDoPrazo'

/** Paga na hora, com uma das formas, ou depois. */
export type FormaDePagar = FormaPagamento | 'depois'

export const FORMAS_DE_PAGAR: [FormaDePagar, string][] = [
  ...FORMAS_PAGAMENTO.map((f): [FormaDePagar, string] => [f, `Pago agora: ${NOME_FORMA[f]}`]),
  ['depois', 'Vai pagar depois ou parcelado'],
]

/** Na hora, recebe-se o total hoje. */
export function lerRecebimento(forma: FormaDePagar, prazo: Prazo, totalCentavos: number) {
  if (forma === 'depois') return prazo
  return { pagamento: { data: hojeNoBrasil(), valorCentavos: totalCentavos, forma } }
}
