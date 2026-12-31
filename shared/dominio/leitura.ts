import { emUsoNaCompetencia, ultimaCompetenciaEmUso, type Instalacao } from './contrato'

export type Leitura = {
  id: string
  instalacaoId: string
  competencia: string
  data: string
  contador: number
}

/** Uma impressora por páginas que precisa de leitura no mês. */
export type LeituraDoMes = {
  instalacaoId: string
  clienteNome: string
  impressora: string
  numeroSerie: string
  local: string | null
  setor: string | null
  anterior: number
  atual: number | null
  cobrada: boolean
}

/** Valor fixo não tem leitura. No mês da retirada quem vale é o contador final. */
export function aceitaLeitura(instalacao: Instalacao, competencia: string): boolean {
  const mesDaSaida = instalacao.retiradaEm && ultimaCompetenciaEmUso(instalacao.retiradaEm)
  return (
    instalacao.paginas !== null && emUsoNaCompetencia(instalacao, competencia) && mesDaSaida !== competencia
  )
}

/** O contador inicial avança quando a impressora passa de valor fixo para páginas. */
export const contadorDePartida = (
  ultima: Pick<Leitura, 'contador'> | undefined,
  { contadorInicial }: Pick<Instalacao, 'contadorInicial'>,
) => Math.max(ultima?.contador ?? 0, contadorInicial)

/** Leituras (ou contador inicial) vizinhas de uma competência, entre as quais o contador precisa ficar. */
export function vizinhas(
  leituras: Leitura[],
  competencia: string,
  limites: Pick<Instalacao, 'contadorInicial' | 'contadorFinal'>,
) {
  const ordenadas = leituras.toSorted((a, b) => a.competencia.localeCompare(b.competencia))
  return {
    anterior: contadorDePartida(
      ordenadas.findLast((l) => l.competencia < competencia),
      limites,
    ),
    proxima: ordenadas.find((l) => l.competencia > competencia)?.contador ?? limites.contadorFinal,
  }
}

/** 1200 → "1.200 páginas" */
export const descreverContador = (contador: number) => `${contador.toLocaleString('pt-BR')} páginas`
