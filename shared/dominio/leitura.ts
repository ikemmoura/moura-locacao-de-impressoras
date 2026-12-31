import { emUsoNaCompetencia, ultimaCompetenciaEmUso, type Contadores, type Instalacao } from './contrato'

export type Leitura = {
  id: string
  instalacaoId: string
  competencia: string
  data: string
  contador: Contadores
}

/** Uma impressora de contrato por páginas que precisa de leitura no mês. */
export type LeituraDoMes = {
  instalacaoId: string
  clienteNome: string
  impressora: string
  numeroSerie: string
  local: string | null
  setor: string | null
  colorida: boolean
  anterior: Contadores
  atual: Contadores | null
  cobrada: boolean
}

export const menorQue = (a: Contadores, b: Contadores) => a.pb < b.pb || a.cor < b.cor
export const mesmosContadores = (a: Contadores, b: Contadores) => a.pb === b.pb && a.cor === b.cor

/** No mês da retirada quem vale é o contador final, então não há leitura. */
export function aceitaLeitura(instalacao: Instalacao, competencia: string): boolean {
  const mesDaSaida = instalacao.retiradaEm && ultimaCompetenciaEmUso(instalacao.retiradaEm)
  return emUsoNaCompetencia(instalacao, competencia) && mesDaSaida !== competencia
}

/** Leituras (ou contador inicial) vizinhas de uma competência, entre as quais o contador precisa ficar. */
export function vizinhas(
  leituras: Leitura[],
  competencia: string,
  limites: Pick<Instalacao, 'contadorInicial' | 'contadorFinal'>,
) {
  const ordenadas = leituras.toSorted((a, b) => a.competencia.localeCompare(b.competencia))
  return {
    anterior: ordenadas.findLast((l) => l.competencia < competencia)?.contador ?? limites.contadorInicial,
    proxima: ordenadas.find((l) => l.competencia > competencia)?.contador ?? limites.contadorFinal,
  }
}

/** { pb: 1200, cor: 0 } → "1.200 P&B". As coloridas só aparecem se houver. */
export function descreverContador({ pb, cor }: Contadores): string {
  const coloridas = cor ? ` e ${cor.toLocaleString('pt-BR')} coloridas` : ''
  return `${pb.toLocaleString('pt-BR')} P&B${coloridas}`
}
