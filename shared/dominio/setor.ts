import { normalizar } from './texto'

type ComSetor = { setor?: string | null }
export type GrupoDeSetor<T> = { setor: string | null; itens: T[] }

/** Ordem alfabética, com os itens sem setor no fim. "Educacao" e "Educação" são o mesmo setor. */
export function agruparPorSetor<T extends ComSetor>(itens: T[]): GrupoDeSetor<T>[] {
  const grupos = [...Map.groupBy(itens, (i) => normalizar(i.setor ?? '')).entries()]
  return grupos
    .toSorted(([a], [b]) => Number(!a) - Number(!b) || a.localeCompare(b))
    .map(([, doSetor]) => ({ setor: doSetor[0]!.setor ?? null, itens: doSetor }))
}

/** Os setores já usados, uma vez cada. */
export const setoresDe = (itens: ComSetor[]): string[] =>
  agruparPorSetor(itens).flatMap(({ setor }) => setor ?? [])

/** "setor Educação", ou vazio para quem não tem. */
export const descreverSetor = ({ setor }: ComSetor): string => (setor ? `setor ${setor}` : '')
