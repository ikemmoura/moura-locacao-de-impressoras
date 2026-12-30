import { Hono } from 'hono'
import { esquemaCliente } from '../../../shared/contratos/cliente'
import { esquemaLote } from '../../../shared/contratos/importacao'
import type { CasosDeUsoClientes } from '../../aplicacao/clientes'
import { lerCorpo, lerPagina } from '../entrada'
import type { AmbienteHttp } from '../tipos'

const SITUACOES: Record<string, boolean | undefined> = { ativos: true, inativos: false, todos: undefined }

function lerSituacao(situacao = 'ativos'): boolean | undefined {
  return Object.hasOwn(SITUACOES, situacao) ? SITUACOES[situacao] : true
}

export function rotasClientes(clientes: CasosDeUsoClientes) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) =>
      c.json(
        await clientes.listar({
          busca: c.req.query('q'),
          ativo: lerSituacao(c.req.query('situacao')),
          pagina: lerPagina(c.req),
        }),
      ),
    )
    .get('/:id', async (c) => c.json(await clientes.buscar(c.req.param('id'))))
    .post('/', async (c) =>
      c.json(await clientes.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaCliente)), 201),
    )
    .post('/importacao', async (c) => {
      const { linhas } = await lerCorpo(c.req, esquemaLote(esquemaCliente))
      return c.json(await clientes.importar(c.get('usuario'), linhas))
    })
    .put('/:id', async (c) =>
      c.json(
        await clientes.alterar(c.get('usuario'), c.req.param('id'), await lerCorpo(c.req, esquemaCliente)),
      ),
    )
}
