import { Hono } from 'hono'
import { esquemaLote } from '../../../shared/contratos/importacao'
import { esquemaModelo } from '../../../shared/contratos/modelo'
import type { CasosDeUsoModelos } from '../../aplicacao/modelos'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasModelos(modelos: CasosDeUsoModelos) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(await modelos.listar({ busca: c.req.query('q'), pagina: lerPagina(c.req) })),
    )
    .get('/:id', async (c) => c.json(await modelos.buscar(c.req.param('id'))))
    .get('/:id/impressoras', async (c) => {
      const filtro = { livre: c.req.query('livre') === '1', pagina: lerPagina(c.req) }
      return c.json(await modelos.impressorasDo(c.req.param('id'), filtro))
    })
    .post('/', async (c) =>
      c.json(await modelos.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaModelo)), 201),
    )
    .post('/importacao', async (c) => {
      const { linhas } = await lerCorpo(c.req, esquemaLote(esquemaModelo))
      return c.json(await modelos.importar(c.get('usuario'), linhas))
    })
    .put('/:id', async (c) => {
      const dados = await lerCorpo(c.req, esquemaModelo)
      return c.json(await modelos.alterar(c.get('usuario'), c.req.param('id'), dados))
    })
}
