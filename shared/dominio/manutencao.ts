import type { StatusImpressora } from './impressora'

export const STATUS_MANUTENCAO = ['aberta', 'concluida', 'cancelada'] as const
export type StatusManutencao = (typeof STATUS_MANUTENCAO)[number]
export const NOME_STATUS_MANUTENCAO: Record<StatusManutencao, string> = {
  aberta: 'Aberto',
  concluida: 'Concluído',
  cancelada: 'Cancelado',
}

export type DadosManutencao = { impressoraId: string; problema: string; abertaEm: string }
export type Conclusao = { concluidaEm: string; solucao: string; custoServicoCentavos: number }

export type Manutencao = DadosManutencao & {
  id: string
  numero: number
  /** Onde a impressora estava ao abrir o chamado. */
  instalacaoId: string | null
  status: StatusManutencao
  /** Guardada ao reabrir, para não digitar de novo. */
  conclusao: Conclusao | null
  motivoCancelamento: string | null
}
export type ResumoManutencao = Manutencao & {
  impressora: string
  numeroSerie: string
  clienteNome: string | null
  local: string | null
  setor: string | null
  custoPecasCentavos: number
}
export type PecaUsada = {
  movimentoId: string
  produto: string
  quantidade: number
  custoCentavos: number
}
export type ManutencaoDetalhada = ResumoManutencao & {
  statusImpressora: StatusImpressora
  pecas: PecaUsada[]
  /** Tudo que esta impressora já custou: serviços, peças e toner. */
  custoDaImpressoraCentavos: number
}

/** Para onde vai, no fim do conserto, a impressora que está fora de um cliente. */
export const DESTINOS = ['disponivel', 'baixada'] as const
export type Destino = (typeof DESTINOS)[number]

/** Com o cliente, ela continua locada: o conserto é feito no local. */
export const statusEmConserto = (atual: StatusImpressora): StatusImpressora =>
  atual === 'locada' ? 'locada' : 'manutencao'

/** Só muda quem estava parada para conserto. */
export const statusDepoisDoConserto = (atual: StatusImpressora, destino: Destino): StatusImpressora =>
  atual === 'manutencao' ? destino : atual

export const custoTotal = (m: Pick<ResumoManutencao, 'conclusao' | 'custoPecasCentavos'>): number =>
  (m.conclusao?.custoServicoCentavos ?? 0) + m.custoPecasCentavos
