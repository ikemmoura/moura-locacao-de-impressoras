/** Minúsculas, sem acento e sem espaços repetidos: base das buscas e comparações. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}
