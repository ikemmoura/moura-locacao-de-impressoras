import { z } from 'zod'
import type { DadosRecepcao } from '../dominio/ordem'
import { inteiro, textoObrigatorio, textoOpcional } from './campos'
import { esquemaItem } from './item'

const recepcao = {
  equipamento: textoObrigatorio('Informe o equipamento'),
  numeroSerie: textoOpcional(60).transform((v) => v && v.toUpperCase()),
  defeito: textoObrigatorio('Informe o defeito relatado', 2000),
  observacoes: textoOpcional(2000),
}
/** O que se anota quando o equipamento chega. O resto é preenchido durante o serviço. */
export const esquemaNovaOrdem = z.object({
  ...recepcao,
  clienteId: z.uuid('Escolha o cliente'),
}) satisfies z.ZodType<DadosRecepcao>
export const esquemaOrdem = z.object({
  ...recepcao,
  servico: textoOpcional(4000),
  maoDeObraCentavos: inteiro('Mão de obra').default(0),
  pecas: z.array(esquemaItem).max(100, 'Use até 100 peças').default([]),
})
export const esquemaSituacaoOrdem = z.object({ status: z.enum(['aberta', 'pronta']) })
export type EntradaNovaOrdem = z.output<typeof esquemaNovaOrdem>
export type EntradaOrdem = z.output<typeof esquemaOrdem>
