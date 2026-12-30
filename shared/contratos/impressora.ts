import { z } from 'zod'
import { STATUS_IMPRESSORA, type DadosImpressora } from '../dominio/impressora'
import { dataOpcional, textoObrigatorio, textoOpcional } from './campos'

const contador = z
  .number({ error: 'Contador inválido' })
  .int('Contador deve ser um número inteiro')
  .min(0, 'Contador não pode ser negativo')
  .max(1_000_000_000, 'Contador alto demais')

const centavosOpcional = z
  .number({ error: 'Valor inválido' })
  .int('Valor inválido')
  .min(0, 'Valor não pode ser negativo')
  .max(1e12, 'Valor alto demais')
  .nullish()
  .transform((v) => v ?? null)

export const esquemaImpressora = z.object({
  numeroSerie: textoObrigatorio('Informe o número de série', 60).transform((v) => v.toUpperCase()),
  patrimonio: textoOpcional(60),
  marca: textoObrigatorio('Informe a marca', 60),
  modelo: textoObrigatorio('Informe o modelo', 100),
  colorida: z.boolean().default(false),
  status: z.enum(STATUS_IMPRESSORA).default('disponivel'),
  contadorPb: contador.default(0),
  contadorCor: contador.default(0),
  dataCompra: dataOpcional,
  valorCompraCentavos: centavosOpcional,
  observacoes: textoOpcional(2000),
}) satisfies z.ZodType<DadosImpressora>

export type EntradaImpressora = z.input<typeof esquemaImpressora>
