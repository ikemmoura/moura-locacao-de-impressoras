import { z } from 'zod'

/** Texto opcional: vazio vira null. */
export const textoOpcional = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, `Use até ${max} caracteres`)
    .nullish()
    .transform((v) => v || null)

export const textoObrigatorio = (mensagem: string, max = 200) =>
  z.string({ error: mensagem }).trim().min(1, mensagem).max(max, `Use até ${max} caracteres`)

export const emailOpcional = textoOpcional().refine(
  (v) => !v || z.email().safeParse(v).success,
  'E-mail inválido',
)

function dataExiste(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false
  const data = new Date(`${texto}T00:00:00Z`)
  return !isNaN(data.getTime()) && data.toISOString().startsWith(texto)
}
export const dataOpcional = textoOpcional(10).refine((v) => !v || dataExiste(v), 'Data inválida')
