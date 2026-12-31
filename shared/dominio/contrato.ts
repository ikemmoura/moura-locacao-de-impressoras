import { competenciaDe, somarDias, umAnoDepois } from './data'

/** A franquia de uma impressora. Preço em centésimos de centavo. */
export type CondicoesPaginas = { franquia: number; preco: number }

/** O que pode mudar depois de o contrato criado. */
export type TermosContrato = {
  vigenciaAte: string | null
  diaVencimento: number
  observacoes: string | null
}
export type DadosContrato = TermosContrato & {
  clienteId: string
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

/** Uma impressora instalada em um contrato. */
export type Instalacao = {
  id: string
  contratoId: string
  impressoraId: string
  enderecoId: string | null
  /** Departamento do cliente, como "Educação". */
  setor: string | null
  /** Cada impressora tem o seu: o valor fixo ou, por páginas, o mínimo. */
  valorMensalCentavos: number
  /** Quem cobra por páginas tem franquia; `null` é valor fixo. */
  paginas: CondicoesPaginas | null
  instaladaEm: string
  /** De onde as páginas começam a contar. */
  contadorInicial: number
  /** Primeiro dia já sem a impressora: quem sai no dia 1º não é cobrada naquele mês. */
  retiradaEm: string | null
  contadorFinal: number | null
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
  /** Alguma impressora instalada é por páginas: o valor mensal é o mínimo. */
  temPaginas: boolean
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

/** Meses já cobrados que mudariam se a impressora saísse na data `fim`. O último é cobrado inteiro. */
export function cobrancasAfetadasPeloFim(cobradas: string[], fim: string, usoNovo: boolean): string[] {
  const ultima = ultimaCompetenciaEmUso(fim)
  return cobradas.filter((c) => c > ultima || (c === ultima && usoNovo))
}

export const proximoReajuste = ({ inicio, ultimoReajuste }: Pick<Contrato, 'inicio' | 'ultimoReajuste'>) =>
  umAnoDepois(ultimoReajuste ?? inicio)

/** `percentual` em centésimos: 4,62% = 462. */
export const reajustar = (valor: number, percentual: number) =>
  Math.round((valor * (10_000 + percentual)) / 10_000)

export function reajustarPaginas(
  { franquia, preco }: CondicoesPaginas,
  percentual: number,
): CondicoesPaginas {
  return { franquia, preco: reajustar(preco, percentual) }
}
