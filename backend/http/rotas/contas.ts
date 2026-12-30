import { Hono } from 'hono'
import { esquemaCancelamento, esquemaPagamento } from '../../../shared/contratos/cobranca'
import { esquemaConta } from '../../../shared/contratos/despesa'
import { CATEGORIAS_DESPESA } from '../../../shared/dominio/despesa'
import type { CasosDeUsoContas } from '../../aplicacao/contas'
import { FILTROS_SITUACAO_CONTA } from '../../aplicacao/portas'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasContas(contas: CasosDeUsoContas) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(
        await contas.listar(c.get('usuario'), {
          busca: c.req.query('q'),
          situacao: FILTROS_SITUACAO_CONTA.find((s) => s === c.req.query('situacao')) ?? 'pendentes',
          categoria: CATEGORIAS_DESPESA.find((s) => s === c.req.query('categoria')),
          pagina: lerPagina(c.req),
        }),
      ),
    )
    .get('/avisos', async (c) => c.json(await contas.avisos(c.get('usuario'))))
    .post('/', async (c) =>
      c.json(await contas.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaConta)), 201),
    )
    .put('/:id', async (c) => {
      const dados = await lerCorpo(c.req, esquemaConta)
      return c.json(await contas.alterar(c.get('usuario'), c.req.param('id'), dados))
    })
    .post('/:id/pagamento', async (c) => {
      const pagamento = await lerCorpo(c.req, esquemaPagamento)
      return c.json(await contas.pagar(c.get('usuario'), c.req.param('id'), pagamento))
    })
    .post('/:id/reabertura', async (c) => c.json(await contas.reabrir(c.get('usuario'), c.req.param('id'))))
    .post('/:id/cancelamento', async (c) => {
      const { motivo } = await lerCorpo(c.req, esquemaCancelamento)
      return c.json(await contas.cancelar(c.get('usuario'), c.req.param('id'), motivo))
    })
}
