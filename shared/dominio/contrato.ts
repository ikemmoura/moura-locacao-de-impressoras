import { competenciaDe, primeiroDia, somarDias, umAnoDepois } from './data'

export const MODALIDADES = ['fixo', 'paginas'] as const
export type Modalidade = (typeof MODALIDADES)[number]
export const NOME_MODALIDADE: Record<Modalidade, string> = {
  fixo: 'Valor fixo por impressora',
  paginas: 'Por páginas, com franquia',
}

/** A franquia de uma impressora. Preços em centésimos de centavo. */
export type CondicoesPaginas = {
  franquiaPb: number
  franquiaCor: number
  precoPb: number
  precoCor: number
}

/** O que pode mudar depois de o contrato criado. */
export type TermosContrato = {
  vigenciaAte: string | null
  diaVencimento: number
  observacoes: string | null
}
export type DadosContrato = TermosContrato & {
  clienteId: string
  modalidade: Modalidade
  inicio: string
  /** Contratos anteriores ao sistema começam a ser cobrados por ele só a partir deste mês. */
  primeiraCompetencia: string
}
export type Contrato = DadosContrato & {
  id: string
  numero: number
  ultimoReajuste: string | null
  /** Primeiro dia já sem contrato. */
  encerradoEm: string | null
}

export type Contadores = { pb: number; cor: number }

/** Uma impressora instalada em um contrato. */
export type Instalacao = {
  id: string
  contratoId: string
  impressoraId: string
  enderecoId: string | null
  /** Departamento do cliente, como "Educação". */
  setor: string | null
  /** Cada impressora tem o seu: o valor fixo ou, na modalidade "paginas", o mínimo. */
  valorMensalCentavos: number
  /** Só existe na modalidade "paginas". */
  paginas: CondicoesPaginas | null
  instaladaEm: string
  contadorInicial: Contadores
  /** Primeiro dia já sem a impressora: trocar no mesmo dia não cobra o dia em dobro. */
  retiradaEm: string | null
  contadorFinal: Contadores | null
}

export type InstalacaoDetalhada = Instalacao & {
  impressora: string
  numeroSerie: string
  local: string | null
}
export type ContratoDetalhado = Contrato & { clienteNome: string; instalacoes: InstalacaoDetalhada[] }
export type ResumoContrato = Contrato & {
  clienteNome: string
  impressorasInstaladas: number
  valorMensalCentavos: number
}

/** Última competência em que algo que terminou na data `fim` (exclusiva) ainda esteve em uso. */
export const ultimaCompetenciaEmUso = (fim: string) => competenciaDe(somarDias(fim, -1))

export function emUsoNaCompetencia(instalacao: Instalacao, competencia: string): boolean {
  const { instaladaEm, retiradaEm } = instalacao
  return (
    competenciaDe(instaladaEm) <= competencia &&
    (!retiradaEm || ultimaCompetenciaEmUso(retiradaEm) >= competencia)
  )
}

/** Meses já cobrados que mudariam se algo terminasse na data `fim`. */
export function cobrancasAfetadasPeloFim(cobradas: string[], fim: string, mudaOUltimoMes = false): string[] {
  const ultima = ultimaCompetenciaEmUso(fim)
  const mesIncompleto = fim !== primeiroDia(competenciaDe(fim))
  return cobradas.filter((c) => c > ultima || (c === ultima && (mesIncompleto || mudaOUltimoMes)))
}

export const proximoReajuste = ({ inicio, ultimoReajuste }: Pick<Contrato, 'inicio' | 'ultimoReajuste'>) =>
  umAnoDepois(ultimoReajuste ?? inicio)

/** `percentual` em centésimos: 4,62% = 462. */
export const reajustar = (valor: number, percentual: number) =>
  Math.round((valor * (10_000 + percentual)) / 10_000)

export function reajustarPaginas(paginas: CondicoesPaginas, percentual: number): CondicoesPaginas {
  return {
    ...paginas,
    precoPb: reajustar(paginas.precoPb, percentual),
    precoCor: reajustar(paginas.precoCor, percentual),
  }
}
