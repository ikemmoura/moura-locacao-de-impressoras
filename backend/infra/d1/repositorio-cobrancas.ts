import { and, count, desc, eq, gte, inArray, lt, ne, or, sql, type SQL } from 'drizzle-orm'
import type {
  Cobranca,
  ContratoACobrar,
  NovaCobranca,
  ResumoCobranca,
} from '../../../shared/dominio/cobranca'
import { competenciaDe, primeiroDia, somarMeses } from '../../../shared/dominio/data'
import { contadorDePartida } from '../../../shared/dominio/leitura'
import { VENDA_NO_BALCAO } from '../../../shared/dominio/venda'
import { ErroAplicacao } from '../../aplicacao/erros'
import type {
  AlteracaoDeCobranca,
  FiltroCobrancas,
  Recorte,
  RegistroAuditoria,
  RepositorioCobrancas,
} from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { paraContrato, paraInstalacaoDetalhada, selecionarInstalacoes } from './repositorio-contratos'
import {
  clientes,
  cobrancaImpressoras,
  cobrancas,
  contratoImpressoras,
  contratos,
  leituras,
  ordens,
  vendas,
} from './tabelas'

const JA_COBRADO = new ErroAplicacao(
  'conflito',
  'Estas cobranças acabaram de ser geradas. Recarregue a página.',
)

const DO_CLIENTE = sql`${clientes.id} = coalesce(${contratos.clienteId}, ${ordens.clienteId}, ${vendas.clienteId})`
/** Só a venda de balcão não tem cliente. */
const NOME_DO_CLIENTE = sql<string>`coalesce(${clientes.nome}, ${VENDA_NO_BALCAO})`
const TEXTO_DE_BUSCA = sql`coalesce(${clientes.busca}, ${textoDeBusca(VENDA_NO_BALCAO)})`

const colunas = {
  cobranca: cobrancas,
  contratoNumero: sql<number | null>`${contratos.numero}`.as('contrato_numero'),
  ordemNumero: sql<number | null>`${ordens.numero}`.as('ordem_numero'),
  vendaNumero: sql<number | null>`${vendas.numero}`.as('venda_numero'),
  clienteNome: NOME_DO_CLIENTE.as('cliente_nome'),
}

type LinhaDeCobranca = {
  cobranca: typeof cobrancas.$inferSelect
  contratoNumero: number | null
  ordemNumero: number | null
  vendaNumero: number | null
  clienteNome: string
}

export class RepositorioCobrancasD1 implements RepositorioCobrancas {
  constructor(private readonly banco: Banco) {}

  async listar(filtro: Recorte & FiltroCobrancas) {
    const db = this.banco.consultas
    const onde = and(
      filtroDeBusca(TEXTO_DE_BUSCA, filtro.busca),
      filtro.competencia ? eq(cobrancas.competencia, filtro.competencia) : undefined,
      filtroDeSituacao(filtro),
    )
    const [linhas, totais] = await db.batch([
      this.selecionar()
        .where(onde)
        .orderBy(desc(cobrancas.vencimento), sql`cliente_nome COLLATE NOCASE`, cobrancas.id)
        .limit(filtro.limite)
        .offset(filtro.pular),
      db
        .select({ total: count() })
        .from(cobrancas)
        .leftJoin(contratos, eq(contratos.id, cobrancas.contratoId))
        .leftJoin(ordens, eq(ordens.id, cobrancas.ordemId))
        .leftJoin(vendas, eq(vendas.id, cobrancas.vendaId))
        .leftJoin(clientes, DO_CLIENTE)
        .where(onde),
    ])
    return { itens: linhas.map(paraResumo), total: totais[0]!.total }
  }

  async validasDoMes(competencia: string) {
    const linhas = await this.selecionar()
      .where(and(eq(cobrancas.competencia, competencia), ne(cobrancas.status, 'cancelada')))
      .orderBy(cobrancas.criadoEm, cobrancas.id)
    return linhas.map(paraResumo)
  }

  async buscar(id: string) {
    const linha = await this.selecionar().where(eq(cobrancas.id, id)).get()
    if (!linha) return undefined
    const { cobranca, ...resto } = linha
    return { ...paraCobranca(cobranca), ...resto }
  }

  async contratosACobrar(competencia: string): Promise<ContratoACobrar[]> {
    const db = this.banco.consultas
    const aCobrar = and(
      sql`${contratos.primeiraCompetencia} <= ${competencia}`,
      sql`(${contratos.encerradoEm} IS NULL OR ${contratos.encerradoEm} > ${primeiroDia(competencia)})`,
    )
    const idsACobrar = db.select({ id: contratos.id }).from(contratos).where(aCobrar)
    const [linhas, instalacoes, lidas, cobradas] = await db.batch([
      db
        .select({ contrato: contratos, clienteNome: sql<string>`${clientes.nome}`.as('cliente_nome') })
        .from(contratos)
        .innerJoin(clientes, eq(clientes.id, contratos.clienteId))
        .where(aCobrar)
        .orderBy(contratos.numero),
      selecionarInstalacoes(this.banco)
        .where(sql`${contratoImpressoras.contratoId} IN ${idsACobrar}`)
        .orderBy(contratoImpressoras.instaladaEm, contratoImpressoras.id),
      // Só importam a leitura do mês e a última já cobrada antes dele.
      db
        .select()
        .from(leituras)
        .where(
          or(
            eq(leituras.competencia, competencia),
            sql`${leituras.competencia} = (SELECT max(x.competencia) FROM leituras x
              JOIN cobranca_impressoras co ON co.instalacao_id = x.instalacao_id AND co.competencia = x.competencia
              WHERE x.instalacao_id = ${leituras.instalacaoId} AND x.competencia < ${competencia})`,
          ),
        ),
      db
        .select()
        .from(cobrancaImpressoras)
        .where(inArray(cobrancaImpressoras.competencia, [somarMeses(competencia, -1), competencia])),
    ])
    const cobradasDe = Map.groupBy(cobradas, (c) => c.instalacaoId)
    const leituraDe = new Map(lidas.map((l) => [`${l.instalacaoId} ${l.competencia === competencia}`, l]))
    const porContrato = Map.groupBy(instalacoes.map(paraInstalacaoDetalhada), (i) => i.contratoId)
    return linhas.map(({ contrato, clienteNome }) => ({
      ...paraContrato(contrato),
      clienteNome,
      instalacoes: (porContrato.get(contrato.id) ?? []).map((i) => ({
        ...i,
        leituraAnterior: contadorDePartida(leituraDe.get(`${i.id} false`), i),
        competenciasCobradas: (cobradasDe.get(i.id) ?? []).map((c) => c.competencia),
        leituraAtual: leituraDe.get(`${i.id} true`)?.contador ?? null,
      })),
    }))
  }

  async totais(hoje: string) {
    const mes = primeiroDia(competenciaDe(hoje))
    const proximoMes = primeiroDia(somarMeses(competenciaDe(hoje), 1))
    const linha = await this.banco.consultas.get<Record<'aReceber' | 'atrasado' | 'recebido', number>>(sql`
      SELECT
        coalesce(sum(CASE WHEN status = 'aberta' AND vencimento >= ${hoje} THEN total_centavos END), 0) AS aReceber,
        coalesce(sum(CASE WHEN status = 'aberta' AND vencimento < ${hoje} THEN total_centavos END), 0) AS atrasado,
        coalesce(sum(CASE WHEN status = 'paga' AND pago_em >= ${mes} AND pago_em < ${proximoMes}
          THEN valor_pago_centavos END), 0) AS recebido
      FROM cobrancas`)
    return {
      aReceberCentavos: linha!.aReceber,
      atrasadoCentavos: linha!.atrasado,
      recebidoCentavos: linha!.recebido,
    }
  }

  async inserir(novas: NovaCobranca[], auditoria: RegistroAuditoria) {
    await this.banco.gravar([inserirCobrancas(novas), ocuparMes(novas)], auditoria, JA_COBRADO)
  }

  async alterar(cobranca: AlteracaoDeCobranca, auditoria: RegistroAuditoria) {
    await this.banco.gravar(alterarCobranca(this.banco, cobranca), auditoria, JA_COBRADO)
  }

  private selecionar() {
    return this.banco.consultas
      .select(colunas)
      .from(cobrancas)
      .leftJoin(contratos, eq(contratos.id, cobrancas.contratoId))
      .leftJoin(ordens, eq(ordens.id, cobrancas.ordemId))
      .leftJoin(vendas, eq(vendas.id, cobrancas.vendaId))
      .leftJoin(clientes, DO_CLIENTE)
  }
}

function paraResumo({ cobranca, ...resto }: LinhaDeCobranca): ResumoCobranca {
  const { itens: _, ...resumo } = paraCobranca(cobranca)
  return { ...resumo, ...resto }
}

function filtroDeSituacao({ situacao, hoje }: FiltroCobrancas): SQL | undefined {
  if (!situacao) return undefined
  if (situacao === 'atrasada') return and(eq(cobrancas.status, 'aberta'), lt(cobrancas.vencimento, hoje))
  if (situacao === 'aberta') return and(eq(cobrancas.status, 'aberta'), gte(cobrancas.vencimento, hoje))
  return eq(cobrancas.status, situacao)
}

/** Cancelar libera as impressoras para cobrar o mês de novo. */
export function alterarCobranca(banco: Banco, { id, ...cobranca }: AlteracaoDeCobranca) {
  const { status, pagamento, motivoCancelamento } = cobranca
  const atualizar = banco.consultas
    .update(cobrancas)
    .set({
      status,
      motivoCancelamento,
      pagoEm: pagamento?.data ?? null,
      valorPagoCentavos: pagamento?.valorCentavos ?? null,
      formaPagamento: pagamento?.forma ?? null,
    })
    .where(eq(cobrancas.id, id))
  const liberarMes = banco.consultas.delete(cobrancaImpressoras).where(eq(cobrancaImpressoras.cobrancaId, id))
  return status === 'cancelada' ? [atualizar, liberarMes] : [atualizar]
}

export function inserirCobrancas(novas: NovaCobranca[]): SQL {
  return sql`
    INSERT INTO cobrancas (id, contrato_id, ordem_id, venda_id, competencia, vencimento, parcela, parcelas, total_centavos, status, itens,
      pago_em, valor_pago_centavos, forma_pagamento)
    SELECT value->>'id', value->>'contratoId', value->>'ordemId', value->>'vendaId', value->>'competencia', value->>'vencimento',
      value->>'parcela', value->>'parcelas', value->>'totalCentavos', value->>'status', value->'itens',
      value->>'$.pagamento.data', value->>'$.pagamento.valorCentavos', value->>'$.pagamento.forma'
    FROM json_each(${JSON.stringify(novas)})`
}

function ocuparMes(novas: NovaCobranca[]): SQL {
  const linhas = novas.flatMap(({ id: cobrancaId, competencia, instalacaoIds }) =>
    instalacaoIds.map((instalacaoId) => ({ instalacaoId, competencia, cobrancaId })),
  )
  return sql`
    INSERT INTO cobranca_impressoras (instalacao_id, competencia, cobranca_id)
    SELECT value->>'instalacaoId', value->>'competencia', value->>'cobrancaId'
    FROM json_each(${JSON.stringify(linhas)})`
}

export function paraCobranca(linha: typeof cobrancas.$inferSelect): Cobranca {
  const { pagoEm, valorPagoCentavos, formaPagamento, criadoEm: _, ...campos } = linha
  return {
    ...campos,
    pagamento: pagoEm ? { data: pagoEm, valorCentavos: valorPagoCentavos!, forma: formaPagamento! } : null,
  }
}
