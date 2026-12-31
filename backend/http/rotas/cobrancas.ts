import { Hono } from 'hono'
import {
  esquemaCancelamento,
  esquemaCompetencia,
  esquemaGeracao,
  esquemaPagamento,
} from '../../../shared/contratos/cobranca'
import { SITUACOES } from '../../../shared/dominio/pagamento'
import type { CasosDeUsoCobrancas } from '../../aplicacao/cobrancas'
import { lerCorpo, lerPagina, validar } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasCobrancas(cobrancas: CasosDeUsoCobrancas) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) => {
      const competencia = c.req.query('competencia')
      return c.json(
        await cobrancas.listar(c.get('usuario'), {
          busca: c.req.query('q'),
          competencia: competencia ? validar(competencia, esquemaCompetencia) : undefined,
          situacao: SITUACOES.find((s) => s === c.req.query('situacao')),
          pagina: lerPagina(c.req),
        }),
      )
    })
    .get('/mes', async (c) => {
      const competencia = validar(c.req.query('competencia'), esquemaCompetencia)
      return c.json(await cobrancas.doMes(c.get('usuario'), competencia))
    })
    .get('/:id', async (c) => c.json(await cobrancas.buscar(c.get('usuario'), c.req.param('id'))))
    .post('/geracao', async (c) => {
      const { competencia } = await lerCorpo(c.req, esquemaGeracao)
      return c.json(await cobrancas.gerar(c.get('usuario'), competencia))
    })
    .post('/:id/pagamento', async (c) => {
      const pagamento = await lerCorpo(c.req, esquemaPagamento)
      return c.json(await cobrancas.receber(c.get('usuario'), c.req.param('id'), pagamento))
    })
    .post('/:id/reabertura', async (c) =>
      c.json(await cobrancas.reabrir(c.get('usuario'), c.req.param('id'))),
    )
    .post('/:id/cancelamento', async (c) => {
      const { motivo } = await lerCorpo(c.req, esquemaCancelamento)
      return c.json(await cobrancas.cancelar(c.get('usuario'), c.req.param('id'), motivo))
    })
}
