import { z } from 'zod'
import { inteiro } from './campos'
import { esquemaRecebimento } from './cobranca'
import { esquemaItem } from './item'

export const esquemaVenda = esquemaRecebimento.extend({
  /** Vazio na venda de balcão. */
  clienteId: z
    .uuid('Escolha o cliente')
    .nullish()
    .transform((v) => v ?? null),
  itens: z.array(esquemaItem).min(1, 'Adicione um produto').max(100, 'Use até 100 produtos'),
  descontoCentavos: inteiro('Desconto').default(0),
})
export type EntradaVenda = z.output<typeof esquemaVenda>
