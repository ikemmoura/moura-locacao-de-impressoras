import { perderiaOProprioAcesso, type DadosUsuario, type Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, RepositorioUsuarios } from './portas'

export class CasosDeUsoUsuarios {
  constructor(
    private readonly usuarios: RepositorioUsuarios,
    private readonly novoId: GeradorDeId,
    private readonly emailAdminInicial?: string,
  ) {}

  /** Converte um e-mail já autenticado em usuário do sistema. */
  async entrar(emailAutenticado: string): Promise<Usuario> {
    const email = emailAutenticado.toLowerCase()
    let usuario = await this.usuarios.buscarPorEmail(email)
    if (!usuario && email === this.emailAdminInicial?.toLowerCase()) {
      await this.usuarios.inserirSeForOPrimeiro({
        id: this.novoId(),
        email,
        nome: email.split('@')[0]!,
        papel: 'admin',
        ativo: true,
      })
      usuario = await this.usuarios.buscarPorEmail(email)
    }
    if (!usuario?.ativo)
      throw new ErroAplicacao(
        'sem-permissao',
        `${email} não tem acesso. Peça a um administrador para liberar.`,
      )
    return usuario
  }

  async listar(ator: Usuario): Promise<Usuario[]> {
    exigirPermissao(ator, 'usuarios')
    return this.usuarios.listar()
  }

  async cadastrar(ator: Usuario, dados: DadosUsuario): Promise<Usuario> {
    exigirPermissao(ator, 'usuarios')
    const usuario = { ...dados, id: this.novoId() }
    await this.usuarios.inserir(usuario, {
      usuarioId: ator.id,
      acao: 'criar',
      entidade: 'usuario',
      entidadeId: usuario.id,
      dados: usuario,
    })
    return usuario
  }

  async alterar(ator: Usuario, id: string, dados: DadosUsuario): Promise<Usuario> {
    exigirPermissao(ator, 'usuarios')
    if (id === ator.id && perderiaOProprioAcesso(ator, dados))
      throw new ErroAplicacao('invalido', 'Você não pode mudar seu próprio e-mail, perfil ou acesso')
    const antes = await this.usuarios.buscar(id)
    if (!antes) throw new ErroAplicacao('nao-encontrado', 'Usuário não encontrado')
    const depois = { ...dados, id }
    await this.usuarios.alterar(depois, {
      usuarioId: ator.id,
      acao: 'alterar',
      entidade: 'usuario',
      entidadeId: id,
      dados: { antes, depois },
    })
    return depois
  }
}
