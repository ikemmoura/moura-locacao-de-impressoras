import { z } from 'zod'
import { FORMAS_PAGAMENTO } from '../dominio/pagamento'
import { competencia, contadores, dataObrigatoria, inteiro, textoObrigatorio } from './campos'

export const esquemaCompetencia = competencia
export const esquemaLeitura = z.object({ instalacaoId: z.uuid(), competencia, contador: contadores })
export const esquemaGeracao = z.object({ competencia })
export const esquemaPagamento = z.object({
  data: dataObrigatoria('Informe a data do pagamento'),
  valorCentavos: inteiro('Valor').min(1, 'Informe o valor'),
  forma: z.enum(FORMAS_PAGAMENTO),
})
export const esquemaCancelamento = z.object({ motivo: textoObrigatorio('Informe o motivo do cancelamento') })
export type DadosLeitura = z.output<typeof esquemaLeitura>
