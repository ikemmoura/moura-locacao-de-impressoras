import { Hono } from 'hono'
import { esquemaCompetencia, esquemaLeitura } from '../../../shared/contratos/cobranca'
import type { CasosDeUsoLeituras } from '../../aplicacao/leituras'
import { lerCorpo, validar } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasLeituras(leituras: CasosDeUsoLeituras) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) => {
      const competencia = validar(c.req.query('competencia'), esquemaCompetencia)
      return c.json(await leituras.listar(c.get('usuario'), competencia))
    })
    .put('/', async (c) =>
      c.json(await leituras.registrar(c.get('usuario'), await lerCorpo(c.req, esquemaLeitura))),
    )
}
