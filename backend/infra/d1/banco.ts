import { SQL } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { SQLiteSyncDialect } from 'drizzle-orm/sqlite-core'
import type { RegistroAuditoria } from '../../aplicacao/portas'
import { ErroAplicacao } from '../../aplicacao/erros'
import { logAuditoria } from './tabelas'

type Gravacao = SQL | { toSQL(): { sql: string; params: unknown[] } }
const dialeto = new SQLiteSyncDialect()

export class Banco {
  readonly consultas

  constructor(private readonly d1: D1Database) {
    this.consultas = drizzle(d1)
  }

  /**
   * Grava tudo e a auditoria em uma única transação.
   * Usa o batch do próprio D1 porque o do Drizzle não aceita SQL escrito à mão.
   */
  async gravar(
    gravacoes: Gravacao[],
    auditoria: RegistroAuditoria,
    emConflito: ErroAplicacao,
  ): Promise<void> {
    const todas = [...gravacoes, this.consultas.insert(logAuditoria).values(auditoria)]
    try {
      await this.d1.batch(
        todas.map((g) => {
          const { sql, params } = g instanceof SQL ? dialeto.sqlToQuery(g) : g.toSQL()
          return this.d1.prepare(sql).bind(...params)
        }),
      )
    } catch (erro) {
      if (violou('UNIQUE', erro)) throw emConflito
      if (violou('CHECK', erro)) throw SALDO_INSUFICIENTE
      if (violou('FOREIGN KEY', erro)) throw EM_USO
      throw erro
    }
  }
}

const violou = (restricao: string, erro: unknown) =>
  erro instanceof Error && erro.message.includes(`${restricao} constraint`)
const EM_USO = new ErroAplicacao(
  'conflito',
  'Um dos itens removidos está em uso, como um local com impressora em contrato, e não pode ser apagado',
)

/** A única regra CHECK do banco é a do saldo de estoque. */
const SALDO_INSUFICIENTE = new ErroAplicacao(
  'conflito',
  'O estoque acabou de mudar e não há saldo suficiente. Recarregue a página.',
  'quantidade',
)

export const agora = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z')
