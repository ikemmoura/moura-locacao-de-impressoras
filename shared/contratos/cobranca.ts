import { z } from 'zod'
import { FORMAS_PAGAMENTO } from '../dominio/pagamento'
import { competencia, contador, dataObrigatoria, dataOpcional, inteiro, textoObrigatorio } from './campos'

export const esquemaCompetencia = competencia
export const esquemaLeitura = z.object({ instalacaoId: z.uuid(), competencia, contador })
export const esquemaGeracao = z.object({ competencia })
export const esquemaPagamento = z.object({
  data: dataObrigatoria('Informe a data do pagamento'),
  valorCentavos: inteiro('Valor').min(1, 'Informe o valor'),
  forma: z.enum(FORMAS_PAGAMENTO),
})
/** Pago na hora ou com vencimento. Sem valor a cobrar, nenhum dos dois. */
export const esquemaRecebimento = z.object({
  vencimento: dataOpcional,
  pagamento: esquemaPagamento.nullish().transform((v) => v ?? null),
})
export const esquemaCancelamento = z.object({ motivo: textoObrigatorio('Informe o motivo do cancelamento') })
export type EntradaRecebimento = z.output<typeof esquemaRecebimento>
export type DadosLeitura = z.output<typeof esquemaLeitura>
