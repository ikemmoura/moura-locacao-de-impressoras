import { z } from 'zod'
import { STATUS_IMPRESSORA, type DadosImpressora } from '../dominio/impressora'
import { dataOpcional, inteiro, numeroSerie, textoOpcional } from './campos'

export const esquemaImpressora = z.object({
  numeroSerie,
  patrimonio: textoOpcional(60),
  status: z.enum(STATUS_IMPRESSORA).default('disponivel'),
  dataCompra: dataOpcional,
  valorCompraCentavos: inteiro('Valor da compra', 1e12)
    .nullish()
    .transform((v) => v ?? null),
  observacoes: textoOpcional(2000),
}) satisfies z.ZodType<DadosImpressora>

export const esquemaNovaImpressora = esquemaImpressora.extend({ modeloId: z.uuid('Escolha o modelo') })

export type EntradaImpressora = z.input<typeof esquemaImpressora>
