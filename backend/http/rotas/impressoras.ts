import { Hono } from 'hono'
import { esquemaImpressora, esquemaNovaImpressora } from '../../../shared/contratos/impressora'
import type { CasosDeUsoImpressoras } from '../../aplicacao/impressoras'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasImpressoras(impressoras: CasosDeUsoImpressoras) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(await impressoras.listar({ busca: c.req.query('q'), pagina: lerPagina(c.req) })),
    )
    .get('/:id', async (c) => c.json(await impressoras.buscar(c.req.param('id'))))
    .post('/', async (c) => {
      const dados = await lerCorpo(c.req, esquemaNovaImpressora)
      return c.json(await impressoras.identificar(c.get('usuario'), dados), 201)
    })
    .put('/:id', async (c) => {
      const dados = await lerCorpo(c.req, esquemaImpressora)
      return c.json(await impressoras.alterar(c.get('usuario'), c.req.param('id'), dados))
    })
}
