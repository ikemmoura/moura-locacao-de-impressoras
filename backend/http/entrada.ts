import type { HonoRequest } from 'hono'
import type { z } from 'zod'
import { ErroAplicacao } from '../aplicacao/erros'

export function validar<T extends z.ZodType>(dado: unknown, esquema: T): z.output<T> {
  const resultado = esquema.safeParse(dado)
  if (resultado.success) return resultado.data
  const problema = resultado.error.issues[0]!
  throw new ErroAplicacao('invalido', problema.message, problema.path.join('.'))
}

export async function lerCorpo<T extends z.ZodType>(
  requisicao: HonoRequest,
  esquema: T,
): Promise<z.output<T>> {
  const corpo = await requisicao.json().catch(() => {
    throw new ErroAplicacao('invalido', 'Requisição inválida')
  })
  return validar(corpo, esquema)
}

export function lerPagina(requisicao: HonoRequest): number {
  const pagina = Number(requisicao.query('pagina'))
  return Number.isSafeInteger(pagina) && pagina > 0 && pagina < 1e6 ? pagina : 1
}
