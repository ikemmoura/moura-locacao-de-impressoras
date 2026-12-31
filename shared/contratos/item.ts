import { z } from 'zod'
import { inteiro } from './campos'

/** Um produto do estoque em uma ordem de serviço ou venda. */
export const esquemaItem = z.object({
  produtoId: z.uuid('Escolha o produto'),
  quantidade: inteiro('Quantidade', 100_000).min(1, 'Informe a quantidade'),
  valorCentavos: inteiro('Preço'),
})
export type EntradaItem = z.output<typeof esquemaItem>
