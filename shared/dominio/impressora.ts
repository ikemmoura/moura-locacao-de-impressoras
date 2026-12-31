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
  marca: string
  modelo: string
  colorida: boolean
  status: StatusImpressora
  contadorPb: number
  contadorCor: number
  dataCompra: string | null
  valorCompraCentavos: number | null
  observacoes: string | null
}
export type Impressora = DadosImpressora & { id: string }

export type ContagemPorStatus = Record<StatusImpressora, number>

export const descreverImpressora = (i: Pick<Impressora, 'marca' | 'modelo' | 'numeroSerie'>) =>
  `${i.marca} ${i.modelo}, série ${i.numeroSerie}`
