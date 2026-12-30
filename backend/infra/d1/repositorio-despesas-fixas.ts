import { asc, desc, eq, gte, and, sql, type SQL } from 'drizzle-orm'
import type { Conta, DespesaFixa } from '../../../shared/dominio/despesa'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { RegistroAuditoria, RepositorioDespesasFixas } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { textoDeBusca } from './busca'
import { paraConta } from './repositorio-contas'
import { contas, despesasFixas } from './tabelas'

const REPETIDA = new ErroAplicacao('conflito', 'Esta despesa acabou de ser alterada. Recarregue a página.')

export class RepositorioDespesasFixasD1 implements RepositorioDespesasFixas {
  constructor(private readonly banco: Banco) {}

  async listar() {
    const linhas = await this.banco.consultas
      .select()
      .from(despesasFixas)
      .orderBy(desc(despesasFixas.ativa), asc(despesasFixas.diaVencimento), asc(despesasFixas.descricao))
      .all()
    return linhas.map(paraDespesa)
  }

  async buscar(id: string) {
    const linha = await this.banco.consultas
      .select()
      .from(despesasFixas)
      .where(eq(despesasFixas.id, id))
      .get()
    return linha && paraDespesa(linha)
  }

  async contasLancadas(despesaId: string, desde: string) {
    const linhas = await this.banco.consultas
      .select()
      .from(contas)
      .where(and(eq(contas.despesaFixaId, despesaId), gte(contas.competencia, desde)))
      .all()
    return linhas.map(paraConta)
  }

  lancadasDesde(competencia: string) {
    return this.banco.consultas
      .select({ despesaFixaId: contas.despesaFixaId, competencia: contas.competencia })
      .from(contas)
      .where(gte(contas.competencia, competencia))
      .all()
  }

  async gravar(despesa: DespesaFixa, lancadas: Conta[], auditoria: RegistroAuditoria) {
    const gravar = this.banco.consultas
      .insert(despesasFixas)
      .values(despesa)
      .onConflictDoUpdate({ target: despesasFixas.id, set: despesa })
    await this.banco.gravar(
      lancadas.length ? [gravar, gravarContas(lancadas)] : [gravar],
      auditoria,
      REPETIDA,
    )
  }

  async lancar(novas: Conta[], auditoria: RegistroAuditoria) {
    await this.banco.gravar([gravarContas(novas)], auditoria, REPETIDA)
  }
}

/**
 * Cria ou atualiza contas vindas de despesas fixas. O mês que outra execução já lançou é ignorado,
 * e uma conta paga ou conferida nesse meio-tempo não é sobrescrita.
 */
function gravarContas(lancadas: Conta[]): SQL {
  const linhas = lancadas.map((c) => ({ ...c, busca: textoDeBusca(c.descricao, c.fornecedor) }))
  return sql`
    INSERT INTO contas (id, despesa_fixa_id, competencia, descricao, categoria, fornecedor, valor_centavos,
      vencimento, observacoes, ajustada, status, motivo_cancelamento, busca)
    SELECT value->>'id', value->>'despesaFixaId', value->>'competencia', value->>'descricao', value->>'categoria',
      value->>'fornecedor', value->>'valorCentavos', value->>'vencimento', value->>'observacoes',
      value->>'ajustada', value->>'status', value->>'motivoCancelamento', value->>'busca'
    FROM json_each(${JSON.stringify(linhas)}) WHERE true
    ON CONFLICT (id) DO UPDATE SET descricao = excluded.descricao, categoria = excluded.categoria,
      fornecedor = excluded.fornecedor, valor_centavos = excluded.valor_centavos, vencimento = excluded.vencimento,
      observacoes = excluded.observacoes, status = excluded.status,
      motivo_cancelamento = excluded.motivo_cancelamento, busca = excluded.busca
      WHERE contas.status <> 'paga' AND NOT contas.ajustada
    ON CONFLICT DO NOTHING`
}

const paraDespesa = ({ criadoEm: _, ...despesa }: typeof despesasFixas.$inferSelect): DespesaFixa => despesa
