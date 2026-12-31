import { Hono } from 'hono'
import { esquemaMovimento, esquemaProduto } from '../../../shared/contratos/estoque'
import type { CasosDeUsoEstoque } from '../../aplicacao/estoque'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasEstoque(estoque: CasosDeUsoEstoque) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(
        await estoque.listar(c.get('usuario'), {
          busca: c.req.query('q'),
          soAcabando: c.req.query('situacao') === 'acabando',
          pagina: lerPagina(c.req),
        }),
      ),
    )
    .get('/:id/movimentos', async (c) =>
      c.json(await estoque.ultimosMovimentos(c.get('usuario'), c.req.param('id'))),
    )
    .post('/', async (c) =>
      c.json(await estoque.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaProduto)), 201),
    )
    .put('/:id', async (c) => {
      const dados = await lerCorpo(c.req, esquemaProduto)
      return c.json(await estoque.alterar(c.get('usuario'), c.req.param('id'), dados))
    })
    .post('/:id/movimentos', async (c) => {
      const dados = await lerCorpo(c.req, esquemaMovimento)
      return c.json(await estoque.movimentar(c.get('usuario'), c.req.param('id'), dados), 201)
    })
    .post('/:id/exclusao', async (c) => c.json(await estoque.excluir(c.get('usuario'), c.req.param('id'))))
}
