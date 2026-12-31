import { Hono } from 'hono'
import { esquemaRecebimento } from '../../../shared/contratos/cobranca'
import { esquemaNovaOrdem, esquemaOrdem, esquemaSituacaoOrdem } from '../../../shared/contratos/ordem'
import type { CasosDeUsoOrdens } from '../../aplicacao/ordens'
import { FILTROS_ORDEM } from '../../aplicacao/portas'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasOrdens(ordens: CasosDeUsoOrdens) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(
        await ordens.listar(c.get('usuario'), {
          busca: c.req.query('q'),
          situacao: FILTROS_ORDEM.find((s) => s === c.req.query('situacao')) ?? 'andamento',
          pagina: lerPagina(c.req),
        }),
      ),
    )
    .get('/:id', async (c) => c.json(await ordens.buscar(c.get('usuario'), c.req.param('id'))))
    .post('/', async (c) =>
      c.json(await ordens.abrir(c.get('usuario'), await lerCorpo(c.req, esquemaNovaOrdem)), 201),
    )
    .put('/:id', async (c) => {
      const dados = await lerCorpo(c.req, esquemaOrdem)
      return c.json(await ordens.alterar(c.get('usuario'), c.req.param('id'), dados))
    })
    .post('/:id/situacao', async (c) => {
      const { status } = await lerCorpo(c.req, esquemaSituacaoOrdem)
      return c.json(await ordens.mudarSituacao(c.get('usuario'), c.req.param('id'), status))
    })
    .post('/:id/entrega', async (c) => {
      const entrega = await lerCorpo(c.req, esquemaRecebimento)
      return c.json(await ordens.entregar(c.get('usuario'), c.req.param('id'), entrega))
    })
    .post('/:id/reabertura', async (c) => c.json(await ordens.reabrir(c.get('usuario'), c.req.param('id'))))
    .post('/:id/cancelamento', async (c) =>
      c.json(await ordens.cancelar(c.get('usuario'), c.req.param('id'))),
    )
}
