import { Hono } from 'hono'
import {
  esquemaContrato,
  esquemaEncerramento,
  esquemaInstalacao,
  esquemaReajuste,
  esquemaRetirada,
  esquemaTermosContrato,
  esquemaValorInstalacao,
} from '../../../shared/contratos/contrato'
import type { CasosDeUsoContratos } from '../../aplicacao/contratos'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasContratos(contratos: CasosDeUsoContratos) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) => {
      const situacao = c.req.query('situacao')
      return c.json(
        await contratos.listar(c.get('usuario'), {
          busca: c.req.query('q'),
          ativo: situacao === 'todos' ? undefined : situacao !== 'encerrados',
          pagina: lerPagina(c.req),
        }),
      )
    })
    .get('/:id', async (c) => c.json(await contratos.buscar(c.get('usuario'), c.req.param('id'))))
    .post('/', async (c) =>
      c.json(await contratos.criar(c.get('usuario'), await lerCorpo(c.req, esquemaContrato)), 201),
    )
    .put('/:id', async (c) => {
      const termos = await lerCorpo(c.req, esquemaTermosContrato)
      return c.json(await contratos.alterar(c.get('usuario'), c.req.param('id'), termos))
    })
    .post('/:id/instalacoes', async (c) => {
      const dados = await lerCorpo(c.req, esquemaInstalacao)
      return c.json(await contratos.instalar(c.get('usuario'), c.req.param('id'), dados), 201)
    })
    .put('/:id/instalacoes/:instalacao', async (c) => {
      const { valorMensalCentavos } = await lerCorpo(c.req, esquemaValorInstalacao)
      const { id, instalacao } = c.req.param()
      return c.json(await contratos.alterarValor(c.get('usuario'), id, instalacao, valorMensalCentavos))
    })
    .post('/:id/instalacoes/:instalacao/retirada', async (c) => {
      const dados = await lerCorpo(c.req, esquemaRetirada)
      const { id, instalacao } = c.req.param()
      return c.json(await contratos.retirar(c.get('usuario'), id, instalacao, dados))
    })
    .post('/:id/reajuste', async (c) => {
      const dados = await lerCorpo(c.req, esquemaReajuste)
      return c.json(await contratos.reajustar(c.get('usuario'), c.req.param('id'), dados))
    })
    .post('/:id/encerramento', async (c) => {
      const { encerradoEm } = await lerCorpo(c.req, esquemaEncerramento)
      return c.json(await contratos.encerrar(c.get('usuario'), c.req.param('id'), encerradoEm))
    })
}
