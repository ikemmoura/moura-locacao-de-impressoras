import { and, count, desc, eq, getTableColumns, isNotNull, isNull, ne, sql, type SQL } from 'drizzle-orm'
import type {
  Contrato,
  ContratoDetalhado,
  Instalacao,
  InstalacaoDetalhada,
} from '../../../shared/dominio/contrato'
import type { Impressora, StatusImpressora } from '../../../shared/dominio/impressora'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { NovaInstalacao, Recorte, RegistroAuditoria, RepositorioContratos } from '../../aplicacao/portas'
import { agora, type Banco } from './banco'
import { filtroDeBusca, naLista } from './busca'
import { inserirImpressoras } from './repositorio-impressoras'
import {
  clientes,
  cobrancaImpressoras,
  contratoImpressoras,
  contratos,
  impressoras,
  modelos,
} from './tabelas'

const GRAVADO_AO_MESMO_TEMPO = new ErroAplicacao(
  'conflito',
  'Outro contrato foi gravado ao mesmo tempo. Tente de novo.',
)
const JA_INSTALADA = new ErroAplicacao('conflito', 'Esta impressora já está em um contrato', 'numeroSerie')

const instalada = and(
  eq(contratoImpressoras.contratoId, contratos.id),
  isNull(contratoImpressoras.retiradaEm),
)

export class RepositorioContratosD1 implements RepositorioContratos {
  constructor(private readonly banco: Banco) {}

  async listar(filtro: Recorte & { ativo?: boolean }) {
    const db = this.banco.consultas
    const onde = and(
      filtroDeBusca(clientes.busca, filtro.busca),
      filtro.ativo === undefined
        ? undefined
        : filtro.ativo
          ? isNull(contratos.encerradoEm)
          : isNotNull(contratos.encerradoEm),
    )
    const [linhas, totais] = await db.batch([
      db
        .select({
          contrato: contratos,
          clienteNome: sql<string>`${clientes.nome}`.as('cliente_nome'),
          instaladas: sql<number>`count(${contratoImpressoras.id})`.as('instaladas'),
          valorMensal: sql<number>`coalesce(sum(${contratoImpressoras.valorMensalCentavos}), 0)`.as(
            'valor_mensal',
          ),
          porPaginas: sql<number>`count(${contratoImpressoras.franquia})`.as('por_paginas'),
        })
        .from(contratos)
        .innerJoin(clientes, eq(clientes.id, contratos.clienteId))
        .leftJoin(contratoImpressoras, instalada)
        .where(onde)
        .groupBy(contratos.id)
        .orderBy(desc(contratos.numero))
        .limit(filtro.limite)
        .offset(filtro.pular),
      db
        .select({ total: count() })
        .from(contratos)
        .innerJoin(clientes, eq(clientes.id, contratos.clienteId))
        .where(onde),
    ])
    return {
      itens: linhas.map((l) => ({
        ...paraContrato(l.contrato),
        clienteNome: l.clienteNome,
        impressorasInstaladas: l.instaladas,
        temPaginas: l.porPaginas > 0,
        valorMensalCentavos: l.valorMensal,
      })),
      total: totais[0]!.total,
    }
  }

  async buscar(id: string): Promise<ContratoDetalhado | undefined> {
    const db = this.banco.consultas
    const [linhas, instalacoes] = await db.batch([
      db
        .select({ contrato: contratos, clienteNome: sql<string>`${clientes.nome}`.as('cliente_nome') })
        .from(contratos)
        .innerJoin(clientes, eq(clientes.id, contratos.clienteId))
        .where(eq(contratos.id, id)),
      selecionarInstalacoes(this.banco)
        .where(eq(contratoImpressoras.contratoId, id))
        .orderBy(contratoImpressoras.instaladaEm, contratoImpressoras.id),
    ])
    const linha = linhas[0]
    if (!linha) return undefined
    return {
      ...paraContrato(linha.contrato),
      clienteNome: linha.clienteNome,
      instalacoes: instalacoes.map(paraInstalacaoDetalhada),
    }
  }

  async competenciasCobradas(instalacaoId: string) {
    const linhas = await this.banco.consultas
      .select({ competencia: cobrancaImpressoras.competencia })
      .from(cobrancaImpressoras)
      .where(eq(cobrancaImpressoras.instalacaoId, instalacaoId))
      .all()
    return linhas.map((l) => l.competencia)
  }

  async clienteTemContratoAtivo(clienteId: string) {
    const achado = await this.banco.consultas
      .select({ id: contratos.id })
      .from(contratos)
      .where(and(eq(contratos.clienteId, clienteId), isNull(contratos.encerradoEm)))
      .get()
    return achado !== undefined
  }

  async impressorasInstaladas(impressoraIds: string[]) {
    const linhas = await this.banco.consultas
      .select({ id: contratoImpressoras.impressoraId })
      .from(contratoImpressoras)
      .where(
        and(naLista(contratoImpressoras.impressoraId, impressoraIds), isNull(contratoImpressoras.retiradaEm)),
      )
    return linhas.map((l) => l.id)
  }

  async inserir(
    contrato: Omit<Contrato, 'numero'>,
    instalacoes: NovaInstalacao[],
    auditoria: RegistroAuditoria,
  ) {
    const db = this.banco.consultas
    const inserir = db.insert(contratos).values({
      ...contrato,
      numero: sql`(SELECT coalesce(max(numero), 0) + 1 FROM contratos)`,
    })
    const marcarLocadas = db
      .update(impressoras)
      .set({ status: 'locada', atualizadoEm: agora() })
      .where(
        naLista(
          impressoras.id,
          instalacoes.map((i) => i.instalacao.impressoraId),
        ),
      )
    await this.banco.gravar(
      [
        inserir,
        inserirImpressoras(instalacoes.flatMap((i) => i.nova ?? [])),
        inserirInstalacoes(instalacoes.map((i) => i.instalacao)),
        marcarLocadas,
      ],
      auditoria,
      GRAVADO_AO_MESMO_TEMPO,
    )
  }

  async alterar(contrato: Contrato, instalacoes: Instalacao[], auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas
      .update(contratos)
      .set(contrato)
      .where(eq(contratos.id, contrato.id))
    const gravacoes = instalacoes.length ? [atualizar, atualizarValores(instalacoes)] : [atualizar]
    await this.banco.gravar(gravacoes, auditoria, GRAVADO_AO_MESMO_TEMPO)
  }

  async gravarInstalacao(
    instalacao: Instalacao,
    status: StatusImpressora,
    auditoria: RegistroAuditoria,
    nova?: Impressora,
  ) {
    const db = this.banco.consultas
    const linha = paraLinhaDeInstalacao(instalacao)
    await this.banco.gravar(
      [
        ...(nova ? [inserirImpressoras([nova])] : []),
        db
          .insert(contratoImpressoras)
          .values(linha)
          .onConflictDoUpdate({ target: contratoImpressoras.id, set: linha }),
        db
          .update(impressoras)
          .set({ status, atualizadoEm: agora() })
          .where(eq(impressoras.id, instalacao.impressoraId)),
      ],
      auditoria,
      JA_INSTALADA,
    )
  }
}

/** Uma única consulta, qualquer que seja o número de impressoras. */
function atualizarValores(instalacoes: Instalacao[]): SQL {
  const valores = JSON.stringify(
    instalacoes.map((i) => ({ id: i.id, valor: i.valorMensalCentavos, ...i.paginas })),
  )
  return sql`
    UPDATE contrato_impressoras SET valor_mensal_centavos = novo.value->>'valor',
      preco = novo.value->>'preco'
    FROM json_each(${valores}) AS novo WHERE contrato_impressoras.id = novo.value->>'id'`
}

function inserirInstalacoes(instalacoes: Instalacao[]): SQL {
  return sql`
    INSERT INTO contrato_impressoras (id, contrato_id, impressora_id, valor_mensal_centavos, instalada_em,
      contador_inicial, setor, franquia, preco)
    SELECT value->>'id', value->>'contratoId', value->>'impressoraId', value->>'valorMensalCentavos',
      value->>'instaladaEm', value->>'contadorInicial', value->>'setor', value->>'franquia', value->>'preco'
    FROM json_each(${JSON.stringify(instalacoes.map(paraLinhaDeInstalacao))})`
}

export function selecionarInstalacoes(banco: Banco) {
  return banco.consultas
    .select({
      ...getTableColumns(contratoImpressoras),
      impressora: sql<string>`${modelos.marca} || ' ' || ${modelos.modelo}`.as('impressora'),
      numeroSerie: sql<string>`${impressoras.numeroSerie}`.as('serie'),
    })
    .from(contratoImpressoras)
    .innerJoin(impressoras, eq(impressoras.id, contratoImpressoras.impressoraId))
    .innerJoin(modelos, eq(modelos.id, impressoras.modeloId))
}

type LinhaContrato = typeof contratos.$inferSelect
type LinhaInstalacao = typeof contratoImpressoras.$inferSelect

export function paraContrato({ criadoEm: _, ...contrato }: LinhaContrato): Contrato {
  return contrato
}

export function paraInstalacao({ franquia, preco, ...campos }: LinhaInstalacao): Instalacao {
  return { ...campos, paginas: franquia === null ? null : { franquia, preco: preco! } }
}

export function paraInstalacaoDetalhada(
  linha: LinhaInstalacao & Pick<InstalacaoDetalhada, 'impressora' | 'numeroSerie'>,
): InstalacaoDetalhada {
  const { impressora, numeroSerie, ...instalacao } = linha
  return { ...paraInstalacao(instalacao), impressora, numeroSerie }
}

function paraLinhaDeInstalacao({ paginas, ...campos }: Instalacao): LinhaInstalacao {
  return { ...campos, franquia: paginas?.franquia ?? null, preco: paginas?.preco ?? null }
}
