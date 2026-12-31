import { z } from 'zod'
import { DESTINOS, type DadosManutencao } from '../dominio/manutencao'
import { dataObrigatoria, inteiro, textoObrigatorio } from './campos'
import { esquemaSaida } from './estoque'

export const esquemaManutencao = z.object({
  impressoraId: z.uuid('Escolha a impressora'),
  problema: textoObrigatorio('Descreva o problema', 1000),
  abertaEm: dataObrigatoria('Informe a data da abertura'),
}) satisfies z.ZodType<DadosManutencao>

export const esquemaConclusao = z.object({
  concluidaEm: dataObrigatoria('Informe a data da conclusão'),
  solucao: textoObrigatorio('Descreva o que foi feito', 1000),
  custoServicoCentavos: inteiro('Custo do serviço'),
  destino: z.enum(DESTINOS),
})
export const esquemaPeca = esquemaSaida
  .pick({ quantidade: true })
  .extend({ produtoId: z.uuid('Escolha a peça') })

export type DadosConclusao = z.output<typeof esquemaConclusao>
export type DadosPeca = z.output<typeof esquemaPeca>
