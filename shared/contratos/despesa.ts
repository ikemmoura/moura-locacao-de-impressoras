import { z } from 'zod'
import { CATEGORIAS_DESPESA } from '../dominio/despesa'
import { competencia, dataObrigatoria, inteiro, textoObrigatorio, textoOpcional } from './campos'

const identificacao = {
  descricao: textoObrigatorio('Informe a descrição'),
  categoria: z.enum(CATEGORIAS_DESPESA, 'Escolha a categoria'),
  fornecedor: textoOpcional(),
  valorCentavos: inteiro('Valor').min(1, 'Informe o valor'),
  observacoes: textoOpcional(2000),
}

export const esquemaConta = z.object({
  ...identificacao,
  vencimento: dataObrigatoria('Informe o vencimento'),
})

export const esquemaDespesaFixa = z
  .object({
    ...identificacao,
    valorVaria: z.boolean().default(false),
    diaVencimento: inteiro('Dia do vencimento').min(1, 'O dia vai de 1 a 31').max(31, 'O dia vai de 1 a 31'),
    inicio: competencia,
    fim: competencia.nullish().transform((v) => v ?? null),
    ativa: z.boolean().default(true),
  })
  .refine((d) => !d.fim || d.fim >= d.inicio, {
    path: ['fim'],
    message: 'O último mês não pode ser antes do primeiro',
  })
