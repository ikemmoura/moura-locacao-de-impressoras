import { count, eq, getTableColumns, sql, type SQL } from 'drizzle-orm'
import { STATUS_IMPRESSORA, type ContagemPorStatus } from '../../../shared/dominio/impressora'
import { chaveDoModelo, type Modelo, type ModeloCadastrado } from '../../../shared/dominio/modelo'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Recorte, RegistroAuditoria, RepositorioModelos } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, naLista } from './busca'
import { modelos } from './tabelas'

const MODELO_REPETIDO = new ErroAplicacao('conflito', 'Este modelo já está cadastrado', 'modelo')

/** Encontra também pelo número de série ou patrimônio de uma das máquinas. */
const TEXTO_DE_BUSCA = sql`${modelos.chave} || ' ' || coalesce(
  (SELECT group_concat(i.busca, ' ') FROM impressoras i WHERE i.modelo_id = ${modelos.id}), '')`

export class RepositorioModelosD1 implements RepositorioModelos {
  constructor(private readonly banco: Banco) {}

  async listar({ busca, limite, pular }: Recorte) {
    const onde = filtroDeBusca(TEXTO_DE_BUSCA, busca)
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

  async inserir(lista: ModeloCadastrado[], auditoria: RegistroAuditoria) {
    await this.banco.gravar([inserirModelos(lista)], auditoria, MODELO_REPETIDO)
  }

  async alterar({ id, quantidade, ...campos }: ModeloCadastrado, auditoria: RegistroAuditoria) {
    const baixadas = sql`(SELECT count(*) FROM impressoras i WHERE i.modelo_id = ${id} AND i.status = 'baixada')`
    const atualizar = this.banco.consultas
      .update(modelos)
      .set({ ...campos, chave: chaveDoModelo(campos), adquiridas: sql`${quantidade} + ${baixadas}` })
      .where(eq(modelos.id, id))
    await this.banco.gravar([atualizar], auditoria, MODELO_REPETIDO)
  }

  private selecionar() {
    return this.banco.consultas
      .select({
        ...getTableColumns(modelos),
        contagem: sql<string>`(SELECT json_group_object(status, total) FROM
          (SELECT i.status, count(*) AS total FROM impressoras i
            WHERE i.modelo_id = ${sql.raw('"modelos"."id"')} GROUP BY i.status))`.as('contagem'),
      })
      .from(modelos)
  }
}

type Linha = typeof modelos.$inferSelect & { contagem: string }

function paraModelo({ adquiridas, contagem: json, chave: _, criadoEm: _c, ...campos }: Linha): Modelo {
  const achados: Partial<ContagemPorStatus> = JSON.parse(json)
  const contagem = Object.fromEntries(STATUS_IMPRESSORA.map((s) => [s, achados[s] ?? 0])) as ContagemPorStatus
  return { ...campos, quantidade: adquiridas - contagem.baixada, contagem }
}

/** Um único parâmetro JSON: o D1 limita parâmetros e consultas por requisição. */
function inserirModelos(lista: ModeloCadastrado[]): SQL {
  const linhas = JSON.stringify(lista.map((m) => ({ ...m, chave: chaveDoModelo(m) })))
  return sql`
    INSERT INTO modelos (id, marca, modelo, chave, adquiridas, observacoes)
    SELECT value->>'id', value->>'marca', value->>'modelo', value->>'chave',
      value->>'quantidade', value->>'observacoes'
    FROM json_each(${linhas})`
}
