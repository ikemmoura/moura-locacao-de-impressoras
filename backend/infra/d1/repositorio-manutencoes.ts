import { and, count, desc, eq, getTableColumns, isNull, sql } from 'drizzle-orm'
import type { StatusImpressora } from '../../../shared/dominio/impressora'
import type {
  Manutencao,
  ManutencaoDetalhada,
  ResumoManutencao,
  StatusManutencao,
} from '../../../shared/dominio/manutencao'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Recorte, RegistroAuditoria, RepositorioManutencoes } from '../../aplicacao/portas'
import { agora, type Banco } from './banco'
import { filtroDeBusca } from './busca'
import { BUSCA_DA_IMPRESSORA } from './repositorio-impressoras'
import {
  clienteEnderecos,
  clientes,
  contratoImpressoras,
  contratos,
  impressoras,
  manutencoes,
  modelos,
  movimentosEstoque,
  produtos,
} from './tabelas'

const JA_ABERTO = new ErroAplicacao('conflito', 'Esta impressora já tem um chamado aberto', 'impressoraId')

/** Uma devolução soma o oposto da saída, então o que voltou ao estoque não custa. */
const CUSTO_DAS_SAIDAS = sql`coalesce(sum(-m.quantidade * m.custo_centavos), 0)`

/** Encontra também pelo cliente. */
const TEXTO_DE_BUSCA = sql`${BUSCA_DA_IMPRESSORA} || ' ' || coalesce(${clientes.busca}, '')`

export class RepositorioManutencoesD1 implements RepositorioManutencoes {
  constructor(private readonly banco: Banco) {}

  async listar(filtro: Recorte & { status?: StatusManutencao }) {
    const onde = and(
      filtro.status && eq(manutencoes.status, filtro.status),
      filtroDeBusca(TEXTO_DE_BUSCA, filtro.busca),
    )
    const [linhas, totais] = await this.banco.consultas.batch([
      this.selecionar()
        .where(onde)
        .orderBy(desc(manutencoes.numero))
        .limit(filtro.limite)
        .offset(filtro.pular),
      this.banco.consultas
        .select({ total: count() })
        .from(manutencoes)
        .innerJoin(impressoras, eq(impressoras.id, manutencoes.impressoraId))
        .innerJoin(modelos, eq(modelos.id, impressoras.modeloId))
        .leftJoin(contratoImpressoras, eq(contratoImpressoras.id, manutencoes.instalacaoId))
        .leftJoin(contratos, eq(contratos.id, contratoImpressoras.contratoId))
        .leftJoin(clientes, eq(clientes.id, contratos.clienteId))
        .where(onde),
    ])
    return { itens: linhas.map(paraResumo), total: totais[0]!.total }
  }

  async buscar(id: string) {
    const linha = await this.banco.consultas.select().from(manutencoes).where(eq(manutencoes.id, id)).get()
    return linha && paraManutencao(linha)
  }

  async detalhar(id: string): Promise<ManutencaoDetalhada | undefined> {
    const linha = await this.selecionar().where(eq(manutencoes.id, id)).get()
    if (!linha) return undefined
    const [pecas, custos] = await this.banco.consultas.batch([
      this.banco.consultas
        .select({
          movimentoId: movimentosEstoque.id,
          produto: produtos.nome,
          quantidade: sql<number>`-${movimentosEstoque.quantidade}`.as('usada'),
          custoCentavos: movimentosEstoque.custoCentavos,
        })
        .from(movimentosEstoque)
        .innerJoin(produtos, eq(produtos.id, movimentosEstoque.produtoId))
        .where(
          and(
            eq(movimentosEstoque.manutencaoId, id),
            eq(movimentosEstoque.tipo, 'saida'),
            sql`NOT EXISTS (SELECT 1 FROM movimentos_estoque d WHERE d.devolucao_de = ${movimentosEstoque.id})`,
          ),
        )
        .orderBy(movimentosEstoque.ordem),
      this.banco.consultas
        .select({
          total: sql<number>`(SELECT ${CUSTO_DAS_SAIDAS} FROM movimentos_estoque m
              WHERE m.impressora_id = ${linha.impressoraId})
            + (SELECT coalesce(sum(x.custo_servico_centavos), 0) FROM manutencoes x
              WHERE x.impressora_id = ${linha.impressoraId} AND x.status = 'concluida')`.as('custo'),
        })
        .from(impressoras)
        .where(eq(impressoras.id, linha.impressoraId)),
    ])
    return {
      ...paraResumo(linha),
      statusImpressora: linha.statusImpressora,
      pecas,
      custoDaImpressoraCentavos: custos[0]!.total,
    }
  }

  async contarAbertas() {
    const linha = await this.banco.consultas
      .select({ total: count() })
      .from(manutencoes)
      .where(eq(manutencoes.status, 'aberta'))
      .get()
    return linha!.total
  }

  async instalacaoAtual(impressoraId: string) {
    const linha = await this.banco.consultas
      .select({ id: contratoImpressoras.id })
      .from(contratoImpressoras)
      .where(and(eq(contratoImpressoras.impressoraId, impressoraId), isNull(contratoImpressoras.retiradaEm)))
      .get()
    return linha?.id
  }

  async inserir(nova: Omit<Manutencao, 'numero'>, status: StatusImpressora, auditoria: RegistroAuditoria) {
    const inserir = this.banco.consultas
      .insert(manutencoes)
      .values({ ...paraLinha(nova), numero: sql`(SELECT coalesce(max(numero), 0) + 1 FROM manutencoes)` })
    await this.gravar(inserir, nova.impressoraId, status, auditoria)
  }

  async alterar(manutencao: Manutencao, status: StatusImpressora, auditoria: RegistroAuditoria) {
    const alterar = this.banco.consultas
      .update(manutencoes)
      .set(paraLinha(manutencao))
      .where(eq(manutencoes.id, manutencao.id))
    await this.gravar(alterar, manutencao.impressoraId, status, auditoria)
  }

  private async gravar(
    gravacao: Parameters<Banco['gravar']>[0][number],
    impressoraId: string,
    status: StatusImpressora,
    auditoria: RegistroAuditoria,
  ) {
    const mudarStatus = this.banco.consultas
      .update(impressoras)
      .set({ status, atualizadoEm: agora() })
      .where(eq(impressoras.id, impressoraId))
    await this.banco.gravar([gravacao, mudarStatus], auditoria, JA_ABERTO)
  }

  private selecionar() {
    return this.banco.consultas
      .select({
        ...getTableColumns(manutencoes),
        impressora: sql<string>`${modelos.marca} || ' ' || ${modelos.modelo}`.as('impressora'),
        numeroSerie: sql<string>`${impressoras.numeroSerie}`.as('serie'),
        statusImpressora: sql<StatusImpressora>`${impressoras.status}`.as('status_impressora'),
        clienteNome: sql<string | null>`${clientes.nome}`.as('cliente_nome'),
        local: sql<string | null>`${clienteEnderecos.descricao}`.as('local'),
        setor: sql<string | null>`${contratoImpressoras.setor}`.as('setor_atual'),
        custoPecasCentavos: sql<number>`(SELECT ${CUSTO_DAS_SAIDAS} FROM movimentos_estoque m
          WHERE m.manutencao_id = ${manutencoes.id})`.as('custo_pecas'),
      })
      .from(manutencoes)
      .innerJoin(impressoras, eq(impressoras.id, manutencoes.impressoraId))
      .innerJoin(modelos, eq(modelos.id, impressoras.modeloId))
      .leftJoin(contratoImpressoras, eq(contratoImpressoras.id, manutencoes.instalacaoId))
      .leftJoin(clienteEnderecos, eq(clienteEnderecos.id, contratoImpressoras.enderecoId))
      .leftJoin(contratos, eq(contratos.id, contratoImpressoras.contratoId))
      .leftJoin(clientes, eq(clientes.id, contratos.clienteId))
  }
}

type Linha = typeof manutencoes.$inferSelect

function paraManutencao(linha: Linha): Manutencao {
  const { concluidaEm, solucao, custoServicoCentavos, criadoEm: _, ...campos } = linha
  return {
    ...campos,
    conclusao: concluidaEm
      ? { concluidaEm, solucao: solucao!, custoServicoCentavos: custoServicoCentavos! }
      : null,
  }
}

type LinhaDetalhada = Linha &
  Pick<
    ManutencaoDetalhada,
    | 'impressora'
    | 'numeroSerie'
    | 'clienteNome'
    | 'local'
    | 'setor'
    | 'custoPecasCentavos'
    | 'statusImpressora'
  >

function paraResumo({ statusImpressora: _, ...linha }: LinhaDetalhada): ResumoManutencao {
  const { impressora, numeroSerie, clienteNome, local, setor, custoPecasCentavos, ...propria } = linha
  return {
    ...paraManutencao(propria),
    impressora,
    numeroSerie,
    clienteNome,
    local,
    setor,
    custoPecasCentavos,
  }
}

const paraLinha = <T extends Pick<Manutencao, 'conclusao'>>({ conclusao, ...campos }: T) => ({
  ...campos,
  concluidaEm: conclusao?.concluidaEm ?? null,
  solucao: conclusao?.solucao ?? null,
  custoServicoCentavos: conclusao?.custoServicoCentavos ?? null,
})
