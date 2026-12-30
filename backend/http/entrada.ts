import type { HonoRequest } from 'hono'
import type { z } from 'zod'
import { ErroAplicacao } from '../aplicacao/erros'

export async function lerCorpo<T extends z.ZodType>(
  requisicao: HonoRequest,
  esquema: T,
): Promise<z.output<T>> {
  const corpo = await requisicao.json().catch(() => {
    throw new ErroAplicacao('invalido', 'Requisição inválida')
  })
  const resultado = esquema.safeParse(corpo)
  if (resultado.success) return resultado.data
  const problema = resultado.error.issues[0]!
  throw new ErroAplicacao('invalido', problema.message, problema.path.join('.'))
}

export function lerPagina(requisicao: HonoRequest): number {
  const pagina = Number(requisicao.query('pagina'))
  return Number.isSafeInteger(pagina) && pagina > 0 && pagina < 1e6 ? pagina : 1
}
