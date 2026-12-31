import { z } from 'zod'
import type { DadosRecepcao } from '../dominio/ordem'
import { dataOpcional, inteiro, textoObrigatorio, textoOpcional } from './campos'
import { esquemaPagamento } from './cobranca'

const recepcao = {
  equipamento: textoObrigatorio('Informe o equipamento'),
  numeroSerie: textoOpcional(60).transform((v) => v && v.toUpperCase()),
  defeito: textoObrigatorio('Informe o defeito relatado', 2000),
  observacoes: textoOpcional(2000),
}
const peca = z.object({
  produtoId: z.uuid('Escolha a peça'),
  quantidade: inteiro('Quantidade', 100_000).min(1, 'Informe a quantidade'),
  valorCentavos: inteiro('Preço'),
})

/** O que se anota quando o equipamento chega. O resto é preenchido durante o serviço. */
export const esquemaNovaOrdem = z.object({
  ...recepcao,
  clienteId: z.uuid('Escolha o cliente'),
}) satisfies z.ZodType<DadosRecepcao>
export const esquemaOrdem = z.object({
  ...recepcao,
  servico: textoOpcional(4000),
  maoDeObraCentavos: inteiro('Mão de obra').default(0),
  pecas: z.array(peca).max(100, 'Use até 100 peças').default([]),
})
export const esquemaSituacaoOrdem = z.object({ status: z.enum(['aberta', 'pronta']) })
/** Pago na hora ou com vencimento. Sem valor a cobrar, nenhum dos dois. */
export const esquemaEntrega = z.object({
  vencimento: dataOpcional,
  pagamento: esquemaPagamento.nullish().transform((v) => v ?? null),
})

export type EntradaNovaOrdem = z.output<typeof esquemaNovaOrdem>
export type EntradaOrdem = z.output<typeof esquemaOrdem>
export type EntradaEntrega = z.output<typeof esquemaEntrega>
