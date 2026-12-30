import { and, count, eq, sql, type SQL } from 'drizzle-orm'
import type { ContagemPorStatus, Impressora, StatusImpressora } from '../../../shared/dominio/impressora'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Recorte, RegistroAuditoria, RepositorioImpressoras } from '../../aplicacao/portas'
import { agora, type Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { impressoras } from './tabelas'

const SERIE_REPETIDA = new ErroAplicacao(
  'conflito',
  'Já existe uma impressora com este número de série',
  'numeroSerie',
)

const buscaDe = (i: Impressora) => textoDeBusca(i.numeroSerie, i.patrimonio, i.marca, i.modelo)

// "Locada" sem contrato é uma impressora importada, à espera do cadastro do contrato.
const LIVRE_PARA_INSTALAR = sql`${impressoras.status} IN ('disponivel', 'locada') AND NOT EXISTS (
  SELECT 1 FROM contrato_impressoras ci WHERE ci.impressora_id = ${impressoras.id} AND ci.retirada_em IS NULL)`

const colunas = {
  id: impressoras.id,
  numeroSerie: impressoras.numeroSerie,
  patrimonio: impressoras.patrimonio,
  marca: impressoras.marca,
  modelo: impressoras.modelo,
  colorida: impressoras.colorida,
  status: impressoras.status,
  contadorPb: impressoras.contadorPb,
  contadorCor: impressoras.contadorCor,
  dataCompra: impressoras.dataCompra,
  valorCompraCentavos: impressoras.valorCompraCentavos,
  observacoes: impressoras.observacoes,
}

export class RepositorioImpressorasD1 implements RepositorioImpressoras {
  constructor(private readonly banco: Banco) {}

  async listar(filtro: Recorte & { status?: StatusImpressora; livre?: boolean }) {
    const db = this.banco.consultas
    const onde = and(
      filtroDeBusca(impressoras.busca, filtro.busca),
      filtro.status && eq(impressoras.status, filtro.status),
      filtro.livre ? LIVRE_PARA_INSTALAR : undefined,
    )
    const [itens, totais] = await db.batch([
      db
        .select(colunas)
        .from(impressoras)
        .where(onde)
        .orderBy(
          sql`${impressoras.marca} COLLATE NOCASE`,
          sql`${impressoras.modelo} COLLATE NOCASE`,
          impressoras.numeroSerie,
        )
        .limit(filtro.limite)
        .offset(filtro.pular),
      db.select({ total: count() }).from(impressoras).where(onde),
    ])
    return { itens, total: totais[0]!.total }
  }

  buscar(id: string): Promise<Impressora | undefined> {
    return this.banco.consultas.select(colunas).from(impressoras).where(eq(impressoras.id, id)).get()
  }

  async numerosDeSerie() {
    const linhas = await this.banco.consultas
      .select({ serie: impressoras.numeroSerie })
      .from(impressoras)
      .all()
    return linhas.map((l) => l.serie)
  }

  async contarPorStatus() {
    const linhas = await this.banco.consultas
      .select({ status: impressoras.status, total: count() })
      .from(impressoras)
      .groupBy(impressoras.status)
      .all()
    const contagem: ContagemPorStatus = { disponivel: 0, locada: 0, manutencao: 0, baixada: 0 }
    for (const { status, total } of linhas) contagem[status] = total
    return contagem
  }

  async inserir(lista: Impressora[], auditoria: RegistroAuditoria) {
    await this.banco.gravar([inserirImpressoras(lista)], auditoria, SERIE_REPETIDA)
  }

  async alterar(impressora: Impressora, auditoria: RegistroAuditoria) {
    const { id, ...campos } = impressora
    const atualizar = this.banco.consultas
      .update(impressoras)
      .set({ ...campos, busca: buscaDe(impressora), atualizadoEm: agora() })
      .where(eq(impressoras.id, id))
    await this.banco.gravar([atualizar], auditoria, SERIE_REPETIDA)
  }
}

/** Um único parâmetro JSON: o D1 limita parâmetros e consultas por requisição. */
function inserirImpressoras(lista: Impressora[]): SQL {
  const linhas = JSON.stringify(lista.map((i) => ({ ...i, colorida: Number(i.colorida), busca: buscaDe(i) })))
  return sql`
    INSERT INTO impressoras (id, numero_serie, patrimonio, marca, modelo, colorida, status,
      contador_pb, contador_cor, data_compra, valor_compra_centavos, observacoes, busca)
    SELECT value->>'id', value->>'numeroSerie', value->>'patrimonio', value->>'marca', value->>'modelo',
      value->>'colorida', value->>'status', value->>'contadorPb', value->>'contadorCor', value->>'dataCompra',
      value->>'valorCompraCentavos', value->>'observacoes', value->>'busca'
    FROM json_each(${linhas})`
}
