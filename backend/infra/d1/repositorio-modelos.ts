import { count, eq, getTableColumns, isNull, sql, sum, type SQL } from 'drizzle-orm'
import { chaveDoModelo, type Modelo, type ModeloCadastrado } from '../../../shared/dominio/modelo'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Recorte, RegistroAuditoria, RepositorioModelos } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, naLista } from './busca'
import { contratoImpressoras, modelos } from './tabelas'

const MODELO_REPETIDO = new ErroAplicacao('conflito', 'Este modelo já está cadastrado', 'modelo')

export class RepositorioModelosD1 implements RepositorioModelos {
  constructor(private readonly banco: Banco) {}

  async listar({ busca, limite, pular }: Recorte) {
    const onde = filtroDeBusca(modelos.chave, busca)
    const [linhas, totais] = await this.banco.consultas.batch([
      this.selecionar().where(onde).orderBy(modelos.chave).limit(limite).offset(pular),
      this.banco.consultas.select({ total: count() }).from(modelos).where(onde),
    ])
    return { itens: linhas.map(paraModelo), total: totais[0]!.total }
  }

  async buscar(id: string) {
    const linha = await this.selecionar().where(eq(modelos.id, id)).get()
    return linha && paraModelo(linha)
  }

  async buscarVarios(ids: string[]) {
    const linhas = await this.selecionar().where(naLista(modelos.id, ids))
    return linhas.map(paraModelo)
  }

  nomes() {
    return this.banco.consultas.select({ marca: modelos.marca, modelo: modelos.modelo }).from(modelos).all()
  }

  async totais() {
    const db = this.banco.consultas
    const [[cadastradas], [instaladas]] = await db.batch([
      db.select({ total: sum(modelos.quantidade).mapWith(Number) }).from(modelos),
      db.select({ total: count() }).from(contratoImpressoras).where(isNull(contratoImpressoras.retiradaEm)),
    ])
    const locadas = instaladas!.total
    return { disponiveis: (cadastradas!.total ?? 0) - locadas, locadas }
  }

  async inserir(lista: ModeloCadastrado[], auditoria: RegistroAuditoria) {
    await this.banco.gravar([inserirModelos(lista)], auditoria, MODELO_REPETIDO)
  }

  async alterar({ id, ...campos }: ModeloCadastrado, auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas
      .update(modelos)
      .set({ ...campos, chave: chaveDoModelo(campos) })
      .where(eq(modelos.id, id))
    await this.banco.gravar([atualizar], auditoria, MODELO_REPETIDO)
  }

  private selecionar() {
    return this.banco.consultas
      .select({
        ...getTableColumns(modelos),
        locadas: sql<number>`(SELECT count(*) FROM contrato_impressoras ci
          JOIN impressoras i ON i.id = ci.impressora_id
          WHERE i.modelo_id = ${sql.raw('"modelos"."id"')} AND ci.retirada_em IS NULL)`.as('locadas'),
      })
      .from(modelos)
  }
}

type Linha = typeof modelos.$inferSelect & { locadas: number }

function paraModelo({ chave: _, criadoEm: _c, ...modelo }: Linha): Modelo {
  return modelo
}

/** Um único parâmetro JSON: o D1 limita parâmetros e consultas por requisição. */
function inserirModelos(lista: ModeloCadastrado[]): SQL {
  const linhas = JSON.stringify(lista.map((m) => ({ ...m, chave: chaveDoModelo(m) })))
  return sql`
    INSERT INTO modelos (id, marca, modelo, chave, quantidade, observacoes)
    SELECT value->>'id', value->>'marca', value->>'modelo', value->>'chave',
      value->>'quantidade', value->>'observacoes'
    FROM json_each(${linhas})`
}
