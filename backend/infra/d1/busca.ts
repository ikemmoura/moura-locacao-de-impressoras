import { sql, type SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import { normalizar } from '../../../shared/dominio/texto'

const MAX_CARACTERES = 100
const MAX_PALAVRAS = 10

/** Conteúdo da coluna `busca`: tudo que identifica o registro, já normalizado. */
export function textoDeBusca(...partes: (string | null | undefined)[]): string {
  return normalizar(partes.filter(Boolean).join(' '))
}

export function palavrasDaBusca(digitado = ''): string[] {
  const texto = normalizar(digitado).slice(0, MAX_CARACTERES)
  if (!texto) return []
  // CPF, CNPJ ou telefone digitado com pontuação: compara só os números.
  const numeroPontuado = /^[\d\s().\/+-]+$/.test(texto) && /\d/.test(texto)
  return numeroPontuado ? [texto.replace(/\D/g, '')] : texto.split(' ').slice(0, MAX_PALAVRAS)
}

/** Um único parâmetro para a lista toda: o D1 limita parâmetros por consulta. */
export const naLista = (coluna: SQLiteColumn, valores: string[]): SQL =>
  sql`${coluna} IN (SELECT value FROM json_each(${JSON.stringify(valores)}))`

/** Todas as palavras precisam aparecer, em qualquer ordem. */
export function filtroDeBusca(coluna: SQLiteColumn | SQL, digitado?: string): SQL | undefined {
  const palavras = palavrasDaBusca(digitado)
  if (!palavras.length) return undefined
  return sql.join(
    palavras.map((palavra) => sql`instr((${coluna}), ${palavra}) > 0`),
    sql` AND `,
  )
}
