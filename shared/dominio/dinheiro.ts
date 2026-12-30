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

// Preço por página tem mais casas que o centavo: é guardado em centésimos de centavo (R$ 0,085 = 850).

export function lerPrecoPorPagina(texto: string): number | null {
  const t = texto.replace(/R\$|\s/g, '').replace(',', '.')
  return /^\d+(\.\d{1,4})?$/.test(t) ? Math.round(Number(t) * 10_000) : null
}

export function formatarPrecoPorPagina(preco: number): string {
  return (preco / 10_000).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 4,
  })
}

export const valorDasPaginas = (paginas: number, preco: number) => Math.round((paginas * preco) / 100)

/** Para preencher campos de edição: 190050 → "1.900,50". */
export const centavosParaTexto = (centavos: number | null | undefined) =>
  centavos == null ? '' : (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
