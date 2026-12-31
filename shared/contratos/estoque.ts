import { z } from 'zod'
import { CATEGORIAS_PRODUTO, type DadosProduto } from '../dominio/estoque'
import { dataObrigatoria, inteiro, textoObrigatorio, textoOpcional } from './campos'

const MAX_UNIDADES = 1_000_000
const quantidade = inteiro('Quantidade', MAX_UNIDADES).min(1, 'Informe a quantidade')
const data = dataObrigatoria('Informe a data')

export const esquemaProduto = z.object({
  nome: textoObrigatorio('Informe o nome do produto'),
  categoria: z.enum(CATEGORIAS_PRODUTO),
  serveEm: textoOpcional(),
  avisarEm: inteiro('Aviso', MAX_UNIDADES).default(0),
  observacoes: textoOpcional(2000),
  ativo: z.boolean().default(true),
}) satisfies z.ZodType<DadosProduto>

export const esquemaCompra = z.object({
  quantidade,
  custoCentavos: inteiro('Custo'),
  data,
  observacao: textoOpcional(),
})
export const esquemaSaida = z.object({
  quantidade,
  data,
  impressoraId: z.uuid().nullable(),
  observacao: textoOpcional(),
})
export const esquemaContagem = z.object({
  /** Quanto existe de fato na prateleira. */
  contado: inteiro('Quantidade', MAX_UNIDADES),
  data,
  observacao: textoOpcional(),
})

export type DadosCompra = z.output<typeof esquemaCompra>
export type DadosSaida = z.output<typeof esquemaSaida>
export type DadosContagem = z.output<typeof esquemaContagem>
