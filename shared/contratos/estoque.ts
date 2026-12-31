import { z } from 'zod'
import { inteiro, textoObrigatorio } from './campos'

const MAX_UNIDADES = 1_000_000

export const esquemaProduto = z.object({
  nome: textoObrigatorio('Informe o nome do produto'),
  avisarEm: inteiro('Aviso', MAX_UNIDADES).default(0),
  precoCentavos: inteiro('Preço')
    .nullish()
    .transform((v) => v ?? null),
  /** Quanto existe na prateleira. Sem ele, o saldo não muda. */
  saldo: inteiro('Quantidade', MAX_UNIDADES).optional(),
})
export const esquemaMovimento = z.object({
  tipo: z.enum(['entrada', 'saida']),
  quantidade: inteiro('Quantidade', MAX_UNIDADES).min(1, 'Informe a quantidade'),
})

export type EntradaProduto = z.output<typeof esquemaProduto>
export type EntradaMovimento = z.output<typeof esquemaMovimento>
