import { Hono } from 'hono'
import { esquemaLeitura } from '../../../shared/contratos/cobranca'
import type { CasosDeUsoLeituras } from '../../aplicacao/leituras'
import { lerCorpo } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasLeituras(leituras: CasosDeUsoLeituras) {
  return new Hono<AmbienteHttp>().put('/', async (c) =>
    c.json(await leituras.registrar(c.get('usuario'), await lerCorpo(c.req, esquemaLeitura))),
  )
}
