import { Hono } from 'hono'
import { esquemaVenda } from '../../../shared/contratos/venda'
import type { CasosDeUsoVendas } from '../../aplicacao/vendas'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasVendas(vendas: CasosDeUsoVendas) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) => {
      const filtro = { busca: c.req.query('q'), pagina: lerPagina(c.req) }
      return c.json(await vendas.listar(c.get('usuario'), filtro))
    })
    .get('/:id', async (c) => c.json(await vendas.buscar(c.get('usuario'), c.req.param('id'))))
    .post('/', async (c) =>
      c.json(await vendas.registrar(c.get('usuario'), await lerCorpo(c.req, esquemaVenda)), 201),
    )
    .post('/:id/cancelamento', async (c) =>
      c.json(await vendas.cancelar(c.get('usuario'), c.req.param('id'))),
    )
}
