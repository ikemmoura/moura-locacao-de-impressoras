import { and, count, eq, sql, sum } from 'drizzle-orm'
import type { ContagemPorStatus, Impressora } from '../../../shared/dominio/impressora'
import { ErroAplicacao } from '../../aplicacao/erros'
import type {
  FiltroImpressoras,
  Recorte,
  RegistroAuditoria,
  RepositorioImpressoras,
} from '../../aplicacao/portas'
import { agora, type Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { impressoras, modelos } from './tabelas'

const SERIE_REPETIDA = new ErroAplicacao(
  'conflito',
  'Já existe uma impressora com este número de série',
  'numeroSerie',
)

/** Encontra pelo modelo, número de série ou patrimônio. */
export const BUSCA_DA_IMPRESSORA = sql`${modelos.chave} || ' ' || ${impressoras.busca}`

const LIVRE_PARA_INSTALAR = sql`${impressoras.status} IN ('disponivel', 'locada') AND NOT EXISTS (
  SELECT 1 FROM contrato_impressoras ci WHERE ci.impressora_id = ${impressoras.id} AND ci.retirada_em IS NULL)`

const colunas = {
  id: impressoras.id,
  modeloId: impressoras.modeloId,
  marca: modelos.marca,
  modelo: modelos.modelo,
  colorida: modelos.colorida,
  numeroSerie: impressoras.numeroSerie,
  patrimonio: impressoras.patrimonio,
  status: impressoras.status,
  dataCompra: impressoras.dataCompra,
  valorCompraCentavos: impressoras.valorCompraCentavos,
  observacoes: impressoras.observacoes,
}

export class RepositorioImpressorasD1 implements RepositorioImpressoras {
  constructor(private readonly banco: Banco) {}

  async listar({ busca, modeloId, livre, limite, pular }: Recorte & FiltroImpressoras) {
    const onde = and(
      filtroDeBusca(BUSCA_DA_IMPRESSORA, busca),
      modeloId ? eq(impressoras.modeloId, modeloId) : undefined,
      livre ? LIVRE_PARA_INSTALAR : undefined,
    )
    const [itens, totais] = await this.banco.consultas.batch([
      this.selecionar()
        .where(onde)
        .orderBy(modelos.chave, impressoras.numeroSerie)
        .limit(limite)
        .offset(pular),
      this.banco.consultas
        .select({ total: count() })
        .from(impressoras)
        .innerJoin(modelos, eq(modelos.id, impressoras.modeloId))
        .where(onde),
    ])
    return { itens, total: totais[0]!.total }
  }

  buscar(id: string): Promise<Impressora | undefined> {
    return this.selecionar().where(eq(impressoras.id, id)).get()
  }

  buscarPorSerie(numeroSerie: string): Promise<Impressora | undefined> {
    return this.selecionar().where(eq(impressoras.numeroSerie, numeroSerie)).get()
  }

  /** As que ainda não têm número de série contam como disponíveis. */
  async contarPorStatus() {
    const db = this.banco.consultas
    const [linhas, [total]] = await db.batch([
      db.select({ status: impressoras.status, total: count() }).from(impressoras).groupBy(impressoras.status),
      db.select({ adquiridas: sum(modelos.adquiridas).mapWith(Number) }).from(modelos),
    ])
    const contagem: ContagemPorStatus = { disponivel: 0, locada: 0, manutencao: 0, baixada: 0 }
    for (const { status, total } of linhas) contagem[status] = total
    const { locada, manutencao, baixada } = contagem
    return { ...contagem, disponivel: (total?.adquiridas ?? 0) - locada - manutencao - baixada }
  }

  async inserir(impressora: Impressora, auditoria: RegistroAuditoria) {
    await this.banco.gravar([inserirImpressora(this.banco, impressora)], auditoria, SERIE_REPETIDA)
  }

  async alterar(impressora: Impressora, auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas
      .update(impressoras)
      .set({ ...paraLinha(impressora), atualizadoEm: agora() })
      .where(eq(impressoras.id, impressora.id))
    await this.banco.gravar([atualizar], auditoria, SERIE_REPETIDA)
  }

  private selecionar() {
    return this.banco.consultas
      .select(colunas)
      .from(impressoras)
      .innerJoin(modelos, eq(modelos.id, impressoras.modeloId))
  }
}

export const inserirImpressora = (banco: Banco, impressora: Impressora) =>
  banco.consultas.insert(impressoras).values(paraLinha(impressora))

/** Marca, modelo e cor são do modelo. */
function paraLinha({ marca: _marca, modelo: _modelo, colorida: _cor, ...campos }: Impressora) {
  return { ...campos, busca: textoDeBusca(campos.numeroSerie, campos.patrimonio) }
}
