import { Hono } from 'hono'
import { esquemaImpressora } from '../../../shared/contratos/impressora'
import { esquemaLote } from '../../../shared/contratos/importacao'
import { STATUS_IMPRESSORA } from '../../../shared/dominio/impressora'
import type { CasosDeUsoImpressoras } from '../../aplicacao/impressoras'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasImpressoras(impressoras: CasosDeUsoImpressoras) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(
        await impressoras.listar({
          busca: c.req.query('q'),
          status: STATUS_IMPRESSORA.find((s) => s === c.req.query('status')),
          livre: c.req.query('livre') === '1',
          pagina: lerPagina(c.req),
        }),
      ),
    )
    .get('/:id', async (c) => c.json(await impressoras.buscar(c.req.param('id'))))
    .post('/', async (c) =>
      c.json(await impressoras.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaImpressora)), 201),
    )
    .post('/importacao', async (c) => {
      const { linhas } = await lerCorpo(c.req, esquemaLote(esquemaImpressora))
      return c.json(await impressoras.importar(c.get('usuario'), linhas))
    })
    .put('/:id', async (c) =>
      c.json(
        await impressoras.alterar(
          c.get('usuario'),
          c.req.param('id'),
          await lerCorpo(c.req, esquemaImpressora),
        ),
      ),
    )
}
