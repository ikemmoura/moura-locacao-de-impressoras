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

export const numeroSerie = textoObrigatorio('Informe o número de série', 60).transform((v) => v.toUpperCase())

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

export const dataObrigatoria = (mensagem: string) =>
  z.string({ error: mensagem }).refine(dataExiste, mensagem)
export const competencia = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'Mês inválido')

export const inteiro = (oque: string, max = 1_000_000_000) =>
  z
    .number({ error: `${oque}: valor inválido` })
    .int(`${oque}: valor inválido`)
    .min(0, `${oque}: não pode ser negativo`)
    .max(max, `${oque}: valor alto demais`)
export const contadores = z.object({ pb: inteiro('Contador P&B'), cor: inteiro('Contador colorido') })
