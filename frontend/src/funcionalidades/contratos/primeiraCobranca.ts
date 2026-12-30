import { competenciaDe, formatarCompetencia, somarMeses } from '../../../../shared/dominio/data'

/** Meses oferecidos em "cobrar a partir de": o do início do contrato e os próximos de hoje. */
export function mesesParaComecar(inicio: string, hoje: string): [string, string][] {
  const doInicio = competenciaDe(inicio || hoje)
  const atual = competenciaDe(hoje)
  const meses = [doInicio, somarMeses(atual, -1), atual, somarMeses(atual, 1)]
  return [...new Set(meses)]
    .filter((m) => m >= doInicio)
    .toSorted()
    .map((m) => [m, formatarCompetencia(m)])
}

/** Contrato antigo já foi cobrado fora do sistema até o mês passado. */
export function mesSugerido(inicio: string, hoje: string): string {
  const doInicio = competenciaDe(inicio || hoje)
  const atual = competenciaDe(hoje)
  return doInicio < somarMeses(atual, -1) ? atual : doInicio
}
