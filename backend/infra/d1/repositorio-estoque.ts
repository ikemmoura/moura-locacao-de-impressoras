import { and, count, desc, eq, gt, lte, sql } from 'drizzle-orm'
import type { Movimento, Produto } from '../../../shared/dominio/estoque'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Recorte, RegistroAuditoria, RepositorioEstoque } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { movimentosEstoque, produtos } from './tabelas'

const MAX_MOVIMENTOS = 10
const NOME_REPETIDO = new ErroAplicacao('conflito', 'Já existe um produto com este nome', 'nome')

const acabando = and(gt(produtos.avisarEm, 0), lte(produtos.saldo, produtos.avisarEm))

export class RepositorioEstoqueD1 implements RepositorioEstoque {
  constructor(private readonly banco: Banco) {}

  async listar({ busca, soAcabando, limite, pular }: Recorte & { soAcabando: boolean }) {
    const db = this.banco.consultas
    const onde = and(filtroDeBusca(produtos.chave, busca), soAcabando ? acabando : undefined)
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

  async ultimosMovimentos(produtoId: string) {
    const linhas = await this.banco.consultas
      .select()
      .from(movimentosEstoque)
      .where(eq(movimentosEstoque.produtoId, produtoId))
      .orderBy(desc(movimentosEstoque.data), desc(movimentosEstoque.ordem))
      .limit(MAX_MOVIMENTOS)
    return linhas.map(({ ordem: _ordem, ...movimento }) => movimento)
  }

  async inserir(produto: Produto, inicial: Movimento | null, auditoria: RegistroAuditoria) {
    // Nasce zerado: é o movimento inicial que põe a quantidade.
    const linha = { ...produto, saldo: 0, chave: textoDeBusca(produto.nome) }
    const inserir = this.banco.consultas.insert(produtos).values(linha)
    await this.banco.gravar([inserir, ...this.aplicar(inicial)], auditoria, NOME_REPETIDO)
  }

  async alterar({ id, nome, avisarEm }: Produto, correcao: Movimento | null, auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas
      .update(produtos)
      .set({ nome, avisarEm, chave: textoDeBusca(nome) })
      .where(eq(produtos.id, id))
    await this.banco.gravar([atualizar, ...this.aplicar(correcao)], auditoria, NOME_REPETIDO)
  }

  async movimentar(movimento: Movimento, auditoria: RegistroAuditoria) {
    await this.banco.gravar(this.aplicar(movimento), auditoria, NOME_REPETIDO)
  }

  async excluir(id: string, auditoria: RegistroAuditoria) {
    const db = this.banco.consultas
    const apagar = [
      db.delete(movimentosEstoque).where(eq(movimentosEstoque.produtoId, id)),
      db.delete(produtos).where(eq(produtos.id, id)),
    ]
    await this.banco.gravar(apagar, auditoria, NOME_REPETIDO)
  }

  /** Soma no próprio banco: dois movimentos ao mesmo tempo não se perdem. */
  private aplicar(movimento: Movimento | null) {
    if (!movimento) return []
    const db = this.banco.consultas
    return [
      db.insert(movimentosEstoque).values({
        ...movimento,
        ordem: sql`(SELECT coalesce(max(ordem), 0) + 1 FROM movimentos_estoque)`,
      }),
      db
        .update(produtos)
        .set({ saldo: sql`${produtos.saldo} + ${movimento.quantidade}` })
        .where(eq(produtos.id, movimento.produtoId)),
    ]
  }
}

function paraProduto({
  chave: _chave,
  criadoEm: _criado,
  ...produto
}: typeof produtos.$inferSelect): Produto {
  return produto
}
