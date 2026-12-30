import type { Celula } from './celula'

export async function abrirArquivo(arquivo: File): Promise<Celula[][]> {
  const nome = arquivo.name.toLowerCase()
  if (nome.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser')
    return (await readSheet(arquivo)) as Celula[][]
  }
  if (nome.endsWith('.csv')) {
    const { default: Papa } = await import('papaparse')
    const texto = decodificar(await arquivo.arrayBuffer())
    return Papa.parse<string[]>(texto, { delimiter: separadorDe(texto) }).data
  }
  throw new Error('Use um arquivo .xlsx ou .csv. No Excel: Arquivo > Salvar como.')
}

/** O Excel brasileiro costuma salvar CSV em windows-1252, e não em UTF-8. */
export function decodificar(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** O separador que mais aparece na linha de títulos. O Excel brasileiro usa ponto e vírgula. */
export function separadorDe(csv: string): string {
  const titulos = csv.split('\n', 1)[0]!
  const ocorrencias = (separador: string) => titulos.split(separador).length
  return [';', ',', '\t'].reduce((melhor, s) => (ocorrencias(s) > ocorrencias(melhor) ? s : melhor))
}
