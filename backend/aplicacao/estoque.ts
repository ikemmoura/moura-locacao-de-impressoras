import type { DadosCompra, DadosContagem, DadosSaida } from '../../shared/contratos/estoque'
import type { Pagina } from '../../shared/contratos/respostas'
import {
  aplicarMovimento,
  type CategoriaProduto,
  type DadosProduto,
  type Movimento,
  type MovimentoDetalhado,
  type Produto,
} from '../../shared/dominio/estoque'
import type { Usuario } from '../../shared/dominio/usuario'
import { impedirDataFutura } from './datas'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type {
  FiltroSituacaoProduto,
  GeradorDeId,
  RegistroAuditoria,
  Relogio,
  RepositorioEstoque,
  RepositorioImpressoras,
} from './portas'

type NovoMovimento = Pick<Movimento, 'tipo' | 'quantidade' | 'data'> & Partial<Movimento>

export class CasosDeUsoEstoque {
  constructor(
    private readonly estoque: RepositorioEstoque,
    private readonly impressoras: Pick<RepositorioImpressoras, 'buscar'>,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(
    ator: Usuario,
    filtro: { busca?: string; situacao: FiltroSituacaoProduto; categoria?: CategoriaProduto; pagina: number },
  ): Promise<Pagina<Produto>> {
    exigirPermissao(ator, 'estoque')
    const { pagina, busca, ...resto } = filtro
    return montarPagina(await this.estoque.listar({ ...recorteDaPagina(pagina, busca), ...resto }), pagina)
  }

  async buscar(ator: Usuario, id: string): Promise<Produto> {
    exigirPermissao(ator, 'estoque')
    const produto = await this.estoque.buscar(id)
    if (!produto) throw new ErroAplicacao('nao-encontrado', 'Produto não encontrado')
    return produto
  }

  async cadastrar(ator: Usuario, dados: DadosProduto): Promise<Produto> {
    exigirPermissao(ator, 'estoque')
    const produto = { ...dados, id: this.novoId(), saldo: 0, custoCentavos: 0 }
    await this.estoque.inserir(produto, auditoria(ator, 'criar', produto.id, produto))
    return produto
  }

  async alterar(ator: Usuario, id: string, dados: DadosProduto): Promise<Produto> {
    const antes = await this.buscar(ator, id)
    const depois = { ...antes, ...dados }
    await this.estoque.alterar(depois, auditoria(ator, 'alterar', id, { antes, depois }))
    return depois
  }

  async movimentos(ator: Usuario, id: string, pagina: number): Promise<Pagina<MovimentoDetalhado>> {
    await this.buscar(ator, id)
    return montarPagina(await this.estoque.movimentos(id, recorteDaPagina(pagina)), pagina)
  }

  async comprar(ator: Usuario, id: string, dados: DadosCompra): Promise<Produto> {
    return this.movimentar(ator, await this.buscar(ator, id), { tipo: 'entrada', ...dados })
  }

  /** Tira do estoque, para uma impressora ou não. `manutencaoId` liga a saída ao chamado. */
  async retirar(ator: Usuario, id: string, dados: DadosSaida, manutencaoId: string | null = null) {
    const produto = await this.buscar(ator, id)
    if (dados.quantidade > produto.saldo)
      throw new ErroAplicacao('conflito', `Só há ${produto.saldo} em estoque`, 'quantidade')
    if (dados.impressoraId && !(await this.impressoras.buscar(dados.impressoraId)))
      throw new ErroAplicacao('invalido', 'Impressora não encontrada', 'impressoraId')
    return this.movimentar(ator, produto, {
      ...dados,
      tipo: 'saida',
      quantidade: -dados.quantidade,
      manutencaoId,
    })
  }

  /** Acerta o saldo pelo que foi contado na prateleira. */
  async contar(ator: Usuario, id: string, { contado, ...dados }: DadosContagem): Promise<Produto> {
    const produto = await this.buscar(ator, id)
    const quantidade = contado - produto.saldo
    if (!quantidade) throw new ErroAplicacao('invalido', 'O saldo já é este', 'contado')
    return this.movimentar(ator, produto, { tipo: 'contagem', quantidade, ...dados })
  }

  /** Desfaz uma saída inteira, pelo mesmo custo. As de um chamado só são desfeitas por ele. */
  async devolver(ator: Usuario, movimentoId: string, manutencaoId: string | null = null): Promise<Produto> {
    exigirPermissao(ator, 'estoque')
    const saida = await this.estoque.buscarMovimento(movimentoId)
    if (saida?.tipo !== 'saida') throw new ErroAplicacao('nao-encontrado', 'Saída não encontrada')
    if (saida.manutencaoId !== manutencaoId)
      throw new ErroAplicacao('conflito', 'Esta peça é de um chamado. Devolva por ele.')
    const { id, quantidade, custoCentavos, impressoraId, produtoId } = saida
    return this.movimentar(ator, await this.buscar(ator, produtoId), {
      tipo: 'devolucao',
      quantidade: -quantidade,
      custoCentavos,
      data: this.hoje(),
      impressoraId,
      manutencaoId,
      devolucaoDe: id,
    })
  }

  private async movimentar(ator: Usuario, antes: Produto, novo: NovoMovimento): Promise<Produto> {
    impedirDataFutura(novo.data, this.hoje(), 'data')
    const movimento: Movimento = {
      custoCentavos: antes.custoCentavos,
      impressoraId: null,
      manutencaoId: null,
      devolucaoDe: null,
      observacao: null,
      ...novo,
      id: this.novoId(),
      produtoId: antes.id,
    }
    const depois = aplicarMovimento(antes, movimento)
    await this.estoque.movimentar(
      movimento,
      depois.custoCentavos,
      auditoria(ator, 'movimentar', antes.id, movimento),
    )
    return depois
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
