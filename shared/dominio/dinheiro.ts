/** "R$ 1.234,56", "1234.56" ou "1.500" → centavos. Devolve null se não for um valor válido. */
export function lerCentavos(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '')
  if (t.includes(',')) {
    if (!/^(\d+|\d{1,3}(\.\d{3})+),\d{1,2}$/.test(t)) return null
    t = t.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  return Math.round(Number(t) * 100)
}

export function formatarReais(centavos: number | null | undefined): string {
  if (centavos == null) return ''
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
