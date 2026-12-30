import { and, asc, count, desc, eq, getTableColumns, gte, lt, lte, sql, type SQL } from 'drizzle-orm'
import { competenciaDe, primeiroDia, somarMeses } from '../../../shared/dominio/data'
import type { Conta, ResumoConta } from '../../../shared/dominio/despesa'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { FiltroContas, Recorte, RegistroAuditoria, RepositorioContas } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { contas, despesasFixas } from './tabelas'

const REPETIDA = new ErroAplicacao('conflito', 'Esta conta acabou de ser gravada. Recarregue a página.')

export class RepositorioContasD1 implements RepositorioContas {
  constructor(private readonly banco: Banco) {}

  async listar(filtro: Recorte & FiltroContas) {
    const onde = and(
      filtroDeBusca(contas.busca, filtro.busca),
      filtro.categoria ? eq(contas.categoria, filtro.categoria) : undefined,
      filtroDeSituacao(filtro),
    )
    // O que falta pagar começa pelo mais urgente; o histórico, pelo mais recente.
    const emAberto = ['pendentes', 'aberta', 'atrasada'].includes(filtro.situacao)
    const [linhas, totais] = await this.banco.consultas.batch([
      this.selecionar()
        .where(onde)
        .orderBy(
          emAberto ? asc(contas.vencimento) : desc(contas.vencimento),
          asc(contas.descricao),
          contas.id,
        )
        .limit(filtro.limite)
        .offset(filtro.pular),
      this.banco.consultas.select({ total: count() }).from(contas).where(onde),
    ])
    return { itens: linhas.map(paraResumo), total: totais[0]!.total }
  }

  async abertasAte(data: string) {
    const linhas = await this.selecionar()
      .where(and(eq(contas.status, 'aberta'), lte(contas.vencimento, data)))
      .orderBy(asc(contas.vencimento), asc(contas.descricao))
      .all()
    return linhas.map(paraResumo)
  }

  async buscar(id: string) {
    const linha = await this.banco.consultas.select().from(contas).where(eq(contas.id, id)).get()
    return linha && paraConta(linha)
  }

  async totais(hoje: string) {
    const mes = primeiroDia(competenciaDe(hoje))
    const proximoMes = primeiroDia(somarMeses(competenciaDe(hoje), 1))
    const linha = await this.banco.consultas.get<Record<'aPagar' | 'atrasado' | 'pago', number>>(sql`
      SELECT
        coalesce(sum(CASE WHEN status = 'aberta' AND vencimento >= ${hoje} THEN valor_centavos END), 0) AS aPagar,
        coalesce(sum(CASE WHEN status = 'aberta' AND vencimento < ${hoje} THEN valor_centavos END), 0) AS atrasado,
        coalesce(sum(CASE WHEN status = 'paga' AND pago_em >= ${mes} AND pago_em < ${proximoMes}
          THEN valor_pago_centavos END), 0) AS pago
      FROM contas`)
    return { aPagarCentavos: linha!.aPagar, atrasadoCentavos: linha!.atrasado, pagoCentavos: linha!.pago }
  }

  async inserir(conta: Conta, auditoria: RegistroAuditoria) {
    await this.banco.gravar(
      [this.banco.consultas.insert(contas).values(paraLinha(conta))],
      auditoria,
      REPETIDA,
    )
  }

  async alterar(conta: Conta, auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas.update(contas).set(paraLinha(conta)).where(eq(contas.id, conta.id))
    await this.banco.gravar([atualizar], auditoria, REPETIDA)
  }

  private selecionar() {
    return this.banco.consultas
      .select({
        ...getTableColumns(contas),
        prevista: sql<number>`coalesce(${despesasFixas.valorVaria} AND NOT ${contas.ajustada}
          AND ${contas.status} = 'aberta', 0)`.as('prevista'),
      })
      .from(contas)
      .leftJoin(despesasFixas, eq(despesasFixas.id, contas.despesaFixaId))
  }
}

function filtroDeSituacao({ situacao, hoje }: FiltroContas): SQL | undefined {
  switch (situacao) {
    case 'todas':
      return undefined
    case 'pendentes':
      return eq(contas.status, 'aberta')
    case 'aberta':
      return and(eq(contas.status, 'aberta'), gte(contas.vencimento, hoje))
    case 'atrasada':
      return and(eq(contas.status, 'aberta'), lt(contas.vencimento, hoje))
    default:
      return eq(contas.status, situacao)
  }
}

type Linha = typeof contas.$inferSelect

export function paraConta(linha: Linha): Conta {
  const { pagoEm, valorPagoCentavos, formaPagamento, busca: _busca, criadoEm: _criado, ...campos } = linha
  return {
    ...campos,
    pagamento: pagoEm ? { data: pagoEm, valorCentavos: valorPagoCentavos!, forma: formaPagamento! } : null,
  }
}

const paraResumo = ({ prevista, ...linha }: Linha & { prevista: number }): ResumoConta => ({
  ...paraConta(linha),
  prevista: Boolean(prevista),
})

function paraLinha({ pagamento, ...campos }: Conta) {
  return {
    ...campos,
    pagoEm: pagamento?.data ?? null,
    valorPagoCentavos: pagamento?.valorCentavos ?? null,
    formaPagamento: pagamento?.forma ?? null,
    busca: textoDeBusca(campos.descricao, campos.fornecedor),
  }
}
