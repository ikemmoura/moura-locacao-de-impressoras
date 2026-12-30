export const MAX_LINHAS_IMPORTACAO = 2000

/** Separa o que já existe (cadastrado ou repetido no próprio arquivo) do que é novo. */
export function separarRepetidos<T>(
  linhas: T[],
  chavesExistentes: Iterable<string>,
  chaveDe: (linha: T) => string,
) {
  const vistas = new Set(chavesExistentes)
  const novos: T[] = []
  const repetidos: T[] = []
  for (const linha of linhas) {
    const chave = chaveDe(linha)
    if (vistas.has(chave)) repetidos.push(linha)
    else {
      vistas.add(chave)
      novos.push(linha)
    }
  }
  return { novos, repetidos }
}
