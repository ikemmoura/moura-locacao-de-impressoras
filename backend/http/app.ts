import { Hono } from 'hono'
import type { RespostaErro } from '../../shared/contratos/respostas'
import { ErroAplicacao, type TipoErro } from '../aplicacao/erros'
import { rotasClientes } from './rotas/clientes'
import { rotasCobrancas } from './rotas/cobrancas'
import { rotasContas } from './rotas/contas'
import { rotasContratos } from './rotas/contratos'
import { rotasDespesasFixas } from './rotas/despesas-fixas'
import { rotasEstoque } from './rotas/estoque'
import { rotasImpressoras } from './rotas/impressoras'
import { rotasLeituras } from './rotas/leituras'
import { rotasManutencoes } from './rotas/manutencoes'
import { rotasModelos } from './rotas/modelos'
import { rotasUsuarios } from './rotas/usuarios'
import type { AmbienteHttp, Dependencias } from './tipos'

const STATUS_HTTP = {
  invalido: 400,
  'nao-autenticado': 401,
  'sem-permissao': 403,
  'nao-encontrado': 404,
  conflito: 409,
  indisponivel: 503,
} as const satisfies Record<TipoErro, number>

const METODOS_DE_LEITURA = ['GET', 'HEAD']

export function criarApp(casos: Dependencias) {
  const app = new Hono<AmbienteHttp>().basePath('/api')

  app.use(async (c, proximo) => {
    const enviaJson = c.req.header('Content-Type')?.startsWith('application/json')
    // Exigir JSON obriga o navegador a fazer preflight, o que barra envios forjados por outros sites.
    if (!METODOS_DE_LEITURA.includes(c.req.method) && !enviaJson)
      return c.json<RespostaErro>({ erro: 'Envie os dados em JSON' }, 415)
    c.header('Cache-Control', 'no-store')
    c.set('usuario', await casos.usuarios.entrar(await casos.autenticar(c.req.raw)))
    await proximo()
  })

  app.get('/eu', (c) => c.json(c.get('usuario')))
  app.get('/painel', async (c) => c.json(await casos.painel.resumir(c.get('usuario'))))
  app.route('/clientes', rotasClientes(casos.clientes))
  app.route('/modelos', rotasModelos(casos.modelos))
  app.route('/impressoras', rotasImpressoras(casos.impressoras))
  app.route('/contratos', rotasContratos(casos.contratos))
  app.route('/leituras', rotasLeituras(casos.leituras))
  app.route('/cobrancas', rotasCobrancas(casos.cobrancas))
  app.route('/contas', rotasContas(casos.contas))
  app.route('/despesas-fixas', rotasDespesasFixas(casos.despesasFixas))
  app.route('/estoque', rotasEstoque(casos.estoque))
  app.route('/manutencoes', rotasManutencoes(casos.manutencoes))
  app.route('/usuarios', rotasUsuarios(casos.usuarios))

  app.notFound((c) => c.json<RespostaErro>({ erro: 'Endereço não encontrado' }, 404))
  app.onError((erro, c) => {
    if (erro instanceof ErroAplicacao)
      return c.json<RespostaErro>({ erro: erro.message, campo: erro.campo }, STATUS_HTTP[erro.tipo])
    console.error(erro)
    return c.json<RespostaErro>({ erro: 'Erro interno. Tente novamente.' }, 500)
  })
  return app
}
