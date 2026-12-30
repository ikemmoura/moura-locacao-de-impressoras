import { formatarCompetencia, somarMeses } from '../../../../shared/dominio/data'

const MESES_A_FRENTE = 60

/** Meses para escolher, a partir de `primeiro`. Mantém na lista o valor já salvo. */
export function opcoesDeMes(primeiro: string, salvo?: string | null): (readonly [string, string])[] {
  const meses = Array.from({ length: MESES_A_FRENTE }, (_, i) => somarMeses(primeiro, i))
  return [...new Set([...(salvo ? [salvo] : []), ...meses])]
    .toSorted()
    .map((m) => [m, formatarCompetencia(m)] as const)
}
