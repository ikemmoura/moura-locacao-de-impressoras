import { z } from 'zod'
import { FORMAS_PAGAMENTO } from '../dominio/pagamento'
import { MAXIMO_DE_PARCELAS } from '../dominio/parcela'
import { competencia, contador, dataObrigatoria, dataOpcional, inteiro, textoObrigatorio } from './campos'

export const esquemaCompetencia = competencia
export const esquemaLeitura = z.object({ instalacaoId: z.uuid(), competencia, contador })
export const esquemaGeracao = z.object({ competencia })
export const esquemaPagamento = z.object({
  data: dataObrigatoria('Informe a data do pagamento'),
  valorCentavos: inteiro('Valor').min(1, 'Informe o valor'),
  forma: z.enum(FORMAS_PAGAMENTO),
})
/** Pago na hora ou com vencimento, em uma ou mais parcelas. Sem valor a cobrar, nenhum dos dois. */
export const esquemaRecebimento = z.object({
  vencimento: dataOpcional,
  pagamento: esquemaPagamento.nullish().transform((v) => v ?? null),
  /** Mensais, a partir do vencimento. Só vale para quem paga depois. */
  parcelas: inteiro('Parcelas', MAXIMO_DE_PARCELAS).min(1, 'Informe as parcelas').default(1),
})
export const esquemaCancelamento = z.object({ motivo: textoObrigatorio('Informe o motivo do cancelamento') })
export type EntradaRecebimento = z.output<typeof esquemaRecebimento>
export type DadosLeitura = z.output<typeof esquemaLeitura>
