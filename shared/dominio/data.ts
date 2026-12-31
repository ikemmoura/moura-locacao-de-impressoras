// Datas são textos "AAAA-MM-DD" e competências (meses) são "AAAA-MM": comparar textos equivale a comparar datas.

const DIA_EM_MS = 86_400_000
const emMs = (data: string) => Date.parse(`${data}T00:00:00Z`)
const emTexto = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export const competenciaDe = (data: string) => data.slice(0, 7)
export const primeiroDia = (competencia: string) => `${competencia}-01`
export const somarDias = (data: string, dias: number) => emTexto(emMs(data) + dias * DIA_EM_MS)
export const diasEntre = (de: string, ate: string) => Math.round((emMs(ate) - emMs(de)) / DIA_EM_MS)

export function somarMeses(competencia: string, meses: number): string {
  const [ano, mes] = competencia.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(ano, mes - 1 + meses, 1)).toISOString().slice(0, 7)
}

export const diasDoMes = (competencia: string) =>
  diasEntre(primeiroDia(competencia), primeiroDia(somarMeses(competencia, 1)))

export const ultimoDia = (competencia: string) => `${competencia}-${diasDoMes(competencia)}`

/** Dia 31 em mês curto vira o último dia do mês. */
export function diaNaCompetencia(competencia: string, dia: number): string {
  return `${competencia}-${String(Math.min(dia, diasDoMes(competencia))).padStart(2, '0')}`
}

/** O mesmo dia, meses depois. */
export const mesesDepois = (data: string, meses: number) =>
  diaNaCompetencia(somarMeses(competenciaDe(data), meses), Number(data.slice(8)))
export const umAnoDepois = (data: string) => mesesDepois(data, 12)

/** Data de hoje no Brasil: o servidor trabalha em UTC, que já virou o dia às 21h. */
export function hojeNoBrasil(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)
}

export const formatarData = (data: string | null) => (data ? data.split('-').reverse().join('/') : '')
export const formatarCompetencia = (competencia: string) => competencia.split('-').reverse().join('/')
