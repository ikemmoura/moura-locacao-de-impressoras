import type { EntradaMovimento, EntradaProduto } from '../../shared/contratos/estoque'
import type { Pagina } from '../../shared/contratos/respostas'
import { variacaoDoSaldo, type Movimento, type Produto } from '../../shared/dominio/estoque'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, RegistroAuditoria, Relogio, RepositorioEstoque } from './portas'

export class CasosDeUsoEstoque {
  constructor(
    private readonly estoque: RepositorioEstoque,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(
    ator: Usuario,
    { pagina, busca, soAcabando }: { busca?: string; soAcabando: boolean; pagina: number },
  ): Promise<Pagina<Produto>> {
    exigirPermissao(ator, 'estoque')
    return montarPagina(await this.estoque.listar({ ...recorteDaPagina(pagina, busca), soAcabando }), pagina)
  }

  async ultimosMovimentos(ator: Usuario, id: string): Promise<Movimento[]> {
    await this.exigir(ator, id)
    return this.estoque.ultimosMovimentos(id)
  }

  async cadastrar(ator: Usuario, { saldo = 0, ...dados }: EntradaProduto): Promise<Produto> {
    exigirPermissao(ator, 'estoque')
    const produto = { ...dados, id: this.novoId(), saldo }
    const registro = auditoria(ator, 'criar', produto.id, produto)
    await this.estoque.inserir(produto, this.correcao(produto.id, saldo), registro)
    return produto
  }

  /** Um saldo diferente do atual corrige a quantidade, e a diferença fica nos movimentos. */
  async alterar(ator: Usuario, id: string, { saldo, ...dados }: EntradaProduto): Promise<Produto> {
    const antes = await this.exigir(ator, id)
    const depois = { ...antes, ...dados, saldo: saldo ?? antes.saldo }
    const registro = auditoria(ator, 'alterar', id, { antes, depois })
    await this.estoque.alterar(depois, this.correcao(id, depois.saldo - antes.saldo), registro)
    return depois
  }

  async movimentar(ator: Usuario, id: string, { tipo, quantidade }: EntradaMovimento): Promise<Produto> {
    const antes = await this.exigir(ator, id)
    if (tipo === 'saida' && quantidade > antes.saldo)
      throw new ErroAplicacao('conflito', `Só há ${antes.saldo} em estoque`, 'quantidade')
    const movimento = this.novoMovimento(id, tipo, variacaoDoSaldo(tipo, quantidade))
    await this.estoque.movimentar(movimento, auditoria(ator, 'movimentar', id, movimento))
    return { ...antes, saldo: antes.saldo + movimento.quantidade }
  }

  async excluir(ator: Usuario, id: string): Promise<Produto> {
    const produto = await this.exigir(ator, id)
    await this.estoque.excluir(id, auditoria(ator, 'excluir', id, produto))
    return produto
  }

  private async exigir(ator: Usuario, id: string): Promise<Produto> {
    exigirPermissao(ator, 'estoque')
    const produto = await this.estoque.buscar(id)
    if (!produto) throw new ErroAplicacao('nao-encontrado', 'Produto não encontrado')
    return produto
  }

  private correcao(produtoId: string, diferenca: number): Movimento | null {
    return diferenca ? this.novoMovimento(produtoId, 'contagem', diferenca) : null
  }

  private novoMovimento(produtoId: string, tipo: Movimento['tipo'], quantidade: number): Movimento {
    return { id: this.novoId(), produtoId, tipo, quantidade, data: this.hoje(), origem: null }
  }
}

function auditoria(
  ator: Usuario,
  acao: RegistroAuditoria['acao'],
  entidadeId: string,
  dados: unknown,
): RegistroAuditoria {
  return { usuarioId: ator.id, acao, entidade: 'produto', entidadeId, dados }
}
