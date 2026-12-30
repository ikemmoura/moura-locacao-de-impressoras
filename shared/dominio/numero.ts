/** "12345" ou "12.345" → 12345. Devolve null se não for um inteiro. */
export function lerInteiro(texto: string): number | null {
  const t = texto.trim()
  if (/^\d+$/.test(t)) return Number(t)
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''))
  return null
}
