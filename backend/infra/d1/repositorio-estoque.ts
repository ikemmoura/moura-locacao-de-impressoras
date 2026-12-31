import { and, count, desc, eq, gt, lte, sql, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import type { Movimento, Produto } from '../../../shared/dominio/estoque'
import { descreverImpressora } from '../../../shared/dominio/impressora'
import { ErroAplicacao } from '../../aplicacao/erros'
import type {
  FiltroProdutos,
  FiltroSituacaoProduto,
  Recorte,
  RegistroAuditoria,
  RepositorioEstoque,
} from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { impressoras, manutencoes, movimentosEstoque, produtos } from './tabelas'

const NOME_REPETIDO = new ErroAplicacao('conflito', 'Já existe um produto com este nome', 'nome')
const JA_DEVOLVIDA = new ErroAplicacao('conflito', 'Esta saída já foi devolvida')

const acabando = and(
  eq(produtos.ativo, true),
  gt(produtos.avisarEm, 0),
  lte(produtos.saldo, produtos.avisarEm),
)
const FILTRO_DE_SITUACAO: Record<FiltroSituacaoProduto, SQL | undefined> = {
  ativos: eq(produtos.ativo, true),
  acabando,
  inativos: eq(produtos.ativo, false),
}

export class RepositorioEstoqueD1 implements RepositorioEstoque {
  constructor(private readonly banco: Banco) {}

  async listar({ busca, situacao, categoria, limite, pular }: Recorte & FiltroProdutos) {
    const db = this.banco.consultas
    const onde = and(
      filtroDeBusca(produtos.busca, busca),
      FILTRO_DE_SITUACAO[situacao],
      categoria && eq(produtos.categoria, categoria),
    )
    const [linhas, totais] = await db.batch([
      db
        .select()
        .from(produtos)
        .where(onde)
        .orderBy(sql`${produtos.nome} COLLATE NOCASE`, produtos.id)
        .limit(limite)
        .offset(pular),
      db.select({ total: count() }).from(produtos).where(onde),
    ])
    return { itens: linhas.map(paraProduto), total: totais[0]!.total }
  }

  async buscar(id: string) {
    const linha = await this.banco.consultas.select().from(produtos).where(eq(produtos.id, id)).get()
    return linha && paraProduto(linha)
  }

  async contarAcabando() {
    const linha = await this.banco.consultas.select({ total: count() }).from(produtos).where(acabando).get()
    return linha!.total
  }

  async inserir(produto: Produto, auditoria: RegistroAuditoria) {
    const linha = { ...produto, ...buscaDe(produto) }
    await this.banco.gravar([this.banco.consultas.insert(produtos).values(linha)], auditoria, NOME_REPETIDO)
  }

  /** Saldo e custo ficam de fora: só `movimentar` os altera. */
  async alterar(
    { id, saldo: _saldo, custoCentavos: _custo, ...dados }: Produto,
    auditoria: RegistroAuditoria,
  ) {
    const atualizar = this.banco.consultas
      .update(produtos)
      .set({ ...dados, ...buscaDe(dados) })
      .where(eq(produtos.id, id))
    await this.banco.gravar([atualizar], auditoria, NOME_REPETIDO)
  }

  async movimentos(produtoId: string, { limite, pular }: Recorte) {
    const db = this.banco.consultas
    const devolucao = alias(movimentosEstoque, 'devolucao')
    const onde = eq(movimentosEstoque.produtoId, produtoId)
    const [linhas, totais] = await db.batch([
      db
        .select({
          movimento: movimentosEstoque,
          impressora: {
            marca: impressoras.marca,
            modelo: impressoras.modelo,
            numeroSerie: impressoras.numeroSerie,
          },
          manutencaoNumero: manutencoes.numero,
          devolucaoId: sql<string | null>`${devolucao.id}`.as('devolucao_id'),
        })
        .from(movimentosEstoque)
        .leftJoin(impressoras, eq(impressoras.id, movimentosEstoque.impressoraId))
        .leftJoin(manutencoes, eq(manutencoes.id, movimentosEstoque.manutencaoId))
        .leftJoin(devolucao, eq(devolucao.devolucaoDe, movimentosEstoque.id))
        .where(onde)
        .orderBy(desc(movimentosEstoque.data), desc(movimentosEstoque.ordem))
        .limit(limite)
        .offset(pular),
      db.select({ total: count() }).from(movimentosEstoque).where(onde),
    ])
    const itens = linhas.map(({ movimento, impressora, manutencaoNumero, devolucaoId }) => ({
      ...paraMovimento(movimento),
      impressora: impressora && descreverImpressora(impressora),
      manutencaoNumero,
      devolvido: devolucaoId !== null,
    }))
    return { itens, total: totais[0]!.total }
  }

  async buscarMovimento(id: string) {
    const linha = await this.banco.consultas
      .select()
      .from(movimentosEstoque)
      .where(eq(movimentosEstoque.id, id))
      .get()
    return linha && paraMovimento(linha)
  }

  async movimentar(movimento: Movimento, novoCusto: number, auditoria: RegistroAuditoria) {
    const db = this.banco.consultas
    const inserir = db.insert(movimentosEstoque).values({
      ...movimento,
      ordem: sql`(SELECT coalesce(max(ordem), 0) + 1 FROM movimentos_estoque)`,
    })
    // Soma no próprio banco: dois movimentos ao mesmo tempo não se perdem.
    const atualizar = db
      .update(produtos)
      .set({ saldo: sql`${produtos.saldo} + ${movimento.quantidade}`, custoCentavos: novoCusto })
      .where(eq(produtos.id, movimento.produtoId))
    await this.banco.gravar([inserir, atualizar], auditoria, JA_DEVOLVIDA)
  }
}

const buscaDe = ({ nome, serveEm }: Pick<Produto, 'nome' | 'serveEm'>) => ({
  busca: textoDeBusca(nome, serveEm),
  chave: textoDeBusca(nome),
})

function paraProduto(linha: typeof produtos.$inferSelect): Produto {
  const { busca: _busca, chave: _chave, criadoEm: _criado, ...produto } = linha
  return produto
}

function paraMovimento(linha: typeof movimentosEstoque.$inferSelect): Movimento {
  const { ordem: _ordem, ...movimento } = linha
  return movimento
}
