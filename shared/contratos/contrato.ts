import { z } from 'zod'
import { MODALIDADES, type DadosContrato, type TermosContrato } from '../dominio/contrato'
import { competenciaDe } from '../dominio/data'
import { competencia, contadores, dataObrigatoria, dataOpcional, inteiro, textoOpcional } from './campos'

const condicoesPaginas = z.object({
  valorMinimoCentavos: inteiro('Valor mínimo'),
  franquiaPb: inteiro('Franquia P&B'),
  franquiaCor: inteiro('Franquia colorida'),
  precoPb: inteiro('Preço da página P&B', 10_000_000),
  precoCor: inteiro('Preço da página colorida', 10_000_000),
})

const termos = {
  vigenciaAte: dataOpcional,
  diaVencimento: inteiro('Dia do vencimento')
    .min(1, 'O dia do vencimento vai de 1 a 31')
    .max(31, 'O dia do vencimento vai de 1 a 31'),
  paginas: condicoesPaginas.nullable(),
  observacoes: textoOpcional(2000),
}

export const esquemaTermosContrato = z.object(termos) satisfies z.ZodType<TermosContrato>

export const esquemaContrato = z
  .object({
    ...termos,
    clienteId: z.uuid('Escolha o cliente'),
    modalidade: z.enum(MODALIDADES),
    inicio: dataObrigatoria('Informe a data de início'),
    primeiraCompetencia: competencia,
  })
  .superRefine((c, contexto) => {
    const erro = (campo: string, message: string) =>
      contexto.addIssue({ code: 'custom', path: [campo], message })
    if ((c.modalidade === 'paginas') !== (c.paginas !== null))
      erro('modalidade', 'As condições por página só valem para contratos por páginas')
    if (c.vigenciaAte && c.vigenciaAte <= c.inicio)
      erro('vigenciaAte', 'O fim da vigência deve ser depois do início')
    if (c.primeiraCompetencia < competenciaDe(c.inicio))
      erro('primeiraCompetencia', 'A cobrança não pode começar antes do contrato')
  }) satisfies z.ZodType<DadosContrato>

export const esquemaInstalacao = z.object({
  impressoraId: z.uuid('Escolha a impressora'),
  enderecoId: z.uuid().nullable(),
  valorMensalCentavos: inteiro('Valor mensal'),
  instaladaEm: dataObrigatoria('Informe a data da instalação'),
  contadorInicial: contadores,
})

export const esquemaRetirada = z.object({
  retiradaEm: dataObrigatoria('Informe a data da retirada'),
  contadorFinal: contadores,
  destino: z.enum(['disponivel', 'manutencao']),
})

export const esquemaValorInstalacao = z.object({ valorMensalCentavos: inteiro('Valor mensal') })
export const esquemaEncerramento = z.object({
  encerradoEm: dataObrigatoria('Informe a data do encerramento'),
})
export const esquemaReajuste = z.object({
  data: dataObrigatoria('Informe a data do reajuste'),
  percentual: inteiro('Percentual', 10_000).min(1, 'Informe o percentual'),
})

export type DadosInstalacao = z.output<typeof esquemaInstalacao>
export type DadosRetirada = z.output<typeof esquemaRetirada>
export type DadosReajuste = z.output<typeof esquemaReajuste>
