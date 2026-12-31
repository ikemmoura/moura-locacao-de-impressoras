import { Hono } from 'hono'
import {
  esquemaCompra,
  esquemaContagem,
  esquemaProduto,
  esquemaSaida,
} from '../../../shared/contratos/estoque'
import { CATEGORIAS_PRODUTO } from '../../../shared/dominio/estoque'
import type { CasosDeUsoEstoque } from '../../aplicacao/estoque'
import { FILTROS_SITUACAO_PRODUTO } from '../../aplicacao/portas'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasEstoque(estoque: CasosDeUsoEstoque) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(
        await estoque.listar(c.get('usuario'), {
          busca: c.req.query('q'),
          situacao: FILTROS_SITUACAO_PRODUTO.find((s) => s === c.req.query('situacao')) ?? 'ativos',
          categoria: CATEGORIAS_PRODUTO.find((s) => s === c.req.query('categoria')),
          pagina: lerPagina(c.req),
        }),
      ),
    )
    .get('/:id', async (c) => c.json(await estoque.buscar(c.get('usuario'), c.req.param('id'))))
    .get('/:id/movimentos', async (c) =>
      c.json(await estoque.movimentos(c.get('usuario'), c.req.param('id'), lerPagina(c.req))),
    )
    .post('/', async (c) =>
      c.json(await estoque.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaProduto)), 201),
    )
    .put('/:id', async (c) => {
      const dados = await lerCorpo(c.req, esquemaProduto)
      return c.json(await estoque.alterar(c.get('usuario'), c.req.param('id'), dados))
    })
    .post('/:id/compras', async (c) => {
      const dados = await lerCorpo(c.req, esquemaCompra)
      return c.json(await estoque.comprar(c.get('usuario'), c.req.param('id'), dados), 201)
    })
    .post('/:id/saidas', async (c) => {
      const dados = await lerCorpo(c.req, esquemaSaida)
      return c.json(await estoque.retirar(c.get('usuario'), c.req.param('id'), dados), 201)
    })
    .post('/:id/contagens', async (c) => {
      const dados = await lerCorpo(c.req, esquemaContagem)
      return c.json(await estoque.contar(c.get('usuario'), c.req.param('id'), dados), 201)
    })
    .post('/movimentos/:id/devolucao', async (c) =>
      c.json(await estoque.devolver(c.get('usuario'), c.req.param('id')), 201),
    )
}
