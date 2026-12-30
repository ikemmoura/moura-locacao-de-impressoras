import { Hono } from 'hono'
import { esquemaUsuario } from '../../../shared/contratos/usuario'
import type { CasosDeUsoUsuarios } from '../../aplicacao/usuarios'
import { lerCorpo } from '../entrada'
import type { AmbienteHttp } from '../tipos'

export function rotasUsuarios(usuarios: CasosDeUsoUsuarios) {
  return new Hono<AmbienteHttp>()
    .get('/', async (c) => c.json(await usuarios.listar(c.get('usuario'))))
    .post('/', async (c) =>
      c.json(await usuarios.cadastrar(c.get('usuario'), await lerCorpo(c.req, esquemaUsuario)), 201),
    )
    .put('/:id', async (c) =>
      c.json(
        await usuarios.alterar(c.get('usuario'), c.req.param('id'), await lerCorpo(c.req, esquemaUsuario)),
      ),
    )
}
