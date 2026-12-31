export const STATUS_IMPRESSORA = ['disponivel', 'locada', 'manutencao', 'baixada'] as const
export type StatusImpressora = (typeof STATUS_IMPRESSORA)[number]

export const NOME_STATUS: Record<StatusImpressora, string> = {
  disponivel: 'Disponível',
  locada: 'Locada',
  manutencao: 'Em manutenção',
  baixada: 'Baixada',
}

export type DadosImpressora = {
  numeroSerie: string
  patrimonio: string | null
  status: StatusImpressora
  dataCompra: string | null
  valorCompraCentavos: number | null
  observacoes: string | null
}
/** Uma máquina com número de série. Marca, modelo e cor vêm do modelo. */
export type Impressora = DadosImpressora & {
  id: string
  modeloId: string
  marca: string
  modelo: string
  colorida: boolean
}

export type ContagemPorStatus = Record<StatusImpressora, number>

export const descreverImpressora = (i: Pick<Impressora, 'marca' | 'modelo' | 'numeroSerie'>) =>
  `${i.marca} ${i.modelo}, série ${i.numeroSerie}`
