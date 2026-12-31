import { z } from 'zod'
import type { DadosContrato, TermosContrato } from '../dominio/contrato'
import { competenciaDe } from '../dominio/data'
import {
  competencia,
  contador,
  dataObrigatoria,
  dataOpcional,
  inteiro,
  numeroSerie,
  textoOpcional,
} from './campos'

const condicoesPaginas = z.object({
  franquia: inteiro('Franquia'),
  preco: inteiro('Preço da página', 10_000_000),
})

const MAX_IMPRESSORAS = 200

const termos = {
  vigenciaAte: dataOpcional,
  diaVencimento: inteiro('Dia do vencimento')
    .min(1, 'O dia do vencimento vai de 1 a 31')
    .max(31, 'O dia do vencimento vai de 1 a 31'),
  observacoes: textoOpcional(2000),
}

export const esquemaTermosContrato = z.object(termos) satisfies z.ZodType<TermosContrato>

const condicoesInstalacao = {
  setor: textoOpcional(80),
  valorMensalCentavos: inteiro('Valor mensal'),
  paginas: condicoesPaginas.nullable(),
}
export const esquemaAlteracaoInstalacao = z.object({
  ...condicoesInstalacao,
  /** Exigido só ao passar de valor fixo para páginas. */
  contadorAtual: contador.nullish(),
})
/** Uma impressora do contrato novo: instalada no dia em que ele começa. */
const impressoraDoContrato = z.object({
  ...condicoesInstalacao,
  modeloId: z.uuid('Escolha o modelo'),
  numeroSerie,
  contadorInicial: contador,
})
export const esquemaInstalacao = impressoraDoContrato.extend({
  instaladaEm: dataObrigatoria('Informe a data da instalação'),
})

export const esquemaContrato = z
  .object({
    ...termos,
    clienteId: z.uuid('Escolha o cliente'),
    inicio: dataObrigatoria('Informe a data de início'),
    primeiraCompetencia: competencia,
    impressoras: z.array(impressoraDoContrato).max(MAX_IMPRESSORAS).default([]),
  })
  .superRefine((c, contexto) => {
    const erro = (campo: string, message: string) =>
      contexto.addIssue({ code: 'custom', path: [campo], message })
    if (c.vigenciaAte && c.vigenciaAte <= c.inicio)
      erro('vigenciaAte', 'O fim da vigência deve ser depois do início')
    if (c.primeiraCompetencia < competenciaDe(c.inicio))
      erro('primeiraCompetencia', 'A cobrança não pode começar antes do contrato')
  }) satisfies z.ZodType<DadosContrato>

export const esquemaRetirada = z.object({
  retiradaEm: dataObrigatoria('Informe a data da retirada'),
  contadorFinal: contador,
})

export const esquemaEncerramento = z.object({
  encerradoEm: dataObrigatoria('Informe a data do encerramento'),
})
export const esquemaReajuste = z.object({
  data: dataObrigatoria('Informe a data do reajuste'),
  percentual: inteiro('Percentual', 10_000).min(1, 'Informe o percentual'),
})

export type DadosNovoContrato = z.output<typeof esquemaContrato>
export type AlteracaoInstalacao = z.output<typeof esquemaAlteracaoInstalacao>
export type DadosInstalacao = z.output<typeof esquemaInstalacao>
export type DadosRetirada = z.output<typeof esquemaRetirada>
export type DadosReajuste = z.output<typeof esquemaReajuste>
