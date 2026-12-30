import { Hono } from 'hono'
import { esquemaDespesaFixa } from '../../../shared/contratos/despesa'
import type { CasosDeUsoDespesasFixas } from '../../aplicacao/despesas-fixas'
import { lerCorpo } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasDespesasFixas(despesas: CasosDeUsoDespesasFixas) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) => c.json(await despesas.listar(c.get('usuario'))))
    .post('/', async (c) =>
      c.json(await despesas.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaDespesaFixa)), 201),
    )
    .put('/:id', async (c) => {
      const dados = await lerCorpo(c.req, esquemaDespesaFixa)
      return c.json(await despesas.alterar(c.get('usuario'), c.req.param('id'), dados))
    })
}
