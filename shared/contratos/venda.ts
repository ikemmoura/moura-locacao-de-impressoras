import { z } from 'zod'
import { MAXIMO_DE_PARCELAS } from '../dominio/parcela'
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
  /** Mensais, a partir do vencimento. Só vale para quem paga depois. */
  parcelas: inteiro('Parcelas', MAXIMO_DE_PARCELAS).min(1, 'Informe as parcelas').default(1),
})
export type EntradaVenda = z.output<typeof esquemaVenda>
