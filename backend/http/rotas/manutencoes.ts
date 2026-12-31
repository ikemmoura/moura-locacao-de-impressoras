import { Hono } from 'hono'
import { esquemaCancelamento } from '../../../shared/contratos/cobranca'
import { esquemaConclusao, esquemaManutencao, esquemaPeca } from '../../../shared/contratos/manutencao'
import { STATUS_MANUTENCAO } from '../../../shared/dominio/manutencao'
import type { CasosDeUsoManutencoes } from '../../aplicacao/manutencoes'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasManutencoes(manutencoes: CasosDeUsoManutencoes) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) => {
      const situacao = c.req.query('situacao')
      return c.json(
        await manutencoes.listar(c.get('usuario'), {
          busca: c.req.query('q'),
          status:
            situacao === 'todas' ? undefined : (STATUS_MANUTENCAO.find((s) => s === situacao) ?? 'aberta'),
          pagina: lerPagina(c.req),
        }),
      )
    })
    .get('/:id', async (c) => c.json(await manutencoes.buscar(c.get('usuario'), c.req.param('id'))))
    .post('/', async (c) =>
      c.json(await manutencoes.abrir(c.get('usuario'), await lerCorpo(c.req, esquemaManutencao)), 201),
    )
    .post('/:id/pecas', async (c) => {
      const peca = await lerCorpo(c.req, esquemaPeca)
      return c.json(await manutencoes.usarPeca(c.get('usuario'), c.req.param('id'), peca), 201)
    })
    .post('/:id/pecas/:movimento/devolucao', async (c) => {
      const { id, movimento } = c.req.param()
      return c.json(await manutencoes.devolverPeca(c.get('usuario'), id, movimento))
    })
    .post('/:id/conclusao', async (c) => {
      const conclusao = await lerCorpo(c.req, esquemaConclusao)
      return c.json(await manutencoes.concluir(c.get('usuario'), c.req.param('id'), conclusao))
    })
    .post('/:id/cancelamento', async (c) => {
      const { motivo } = await lerCorpo(c.req, esquemaCancelamento)
      return c.json(await manutencoes.cancelar(c.get('usuario'), c.req.param('id'), motivo))
    })
    .post('/:id/reabertura', async (c) =>
      c.json(await manutencoes.reabrir(c.get('usuario'), c.req.param('id'))),
    )
}
