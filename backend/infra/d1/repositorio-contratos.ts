import { and, count, desc, eq, getTableColumns, isNotNull, isNull, ne, sql, type SQL } from 'drizzle-orm'
import type {
  Contrato,
  ContratoDetalhado,
  Instalacao,
  InstalacaoDetalhada,
} from '../../../shared/dominio/contrato'
import type { Impressora, StatusImpressora } from '../../../shared/dominio/impressora'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Recorte, RegistroAuditoria, RepositorioContratos } from '../../aplicacao/portas'
import { agora, type Banco } from './banco'
import { filtroDeBusca } from './busca'
import { inserirImpressora } from './repositorio-impressoras'
import {
  clienteEnderecos,
  clientes,
  cobrancaImpressoras,
  contratoImpressoras,
  contratos,
  impressoras,
  modelos,
} from './tabelas'

const NUMERO_REPETIDO = new ErroAplicacao(
  'conflito',
  'Outro contrato foi criado ao mesmo tempo. Tente de novo.',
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

  async impressoraEstaInstalada(impressoraId: string) {
    const achada = await this.banco.consultas
      .select({ id: contratoImpressoras.id })
      .from(contratoImpressoras)
      .where(and(eq(contratoImpressoras.impressoraId, impressoraId), isNull(contratoImpressoras.retiradaEm)))
      .get()
    return achada !== undefined
  }

  async inserir(contrato: Omit<Contrato, 'numero'>, auditoria: RegistroAuditoria) {
    const inserir = this.banco.consultas.insert(contratos).values({
      ...contrato,
      numero: sql`(SELECT coalesce(max(numero), 0) + 1 FROM contratos)`,
    })
    await this.banco.gravar([inserir], auditoria, NUMERO_REPETIDO)
  }

  async alterar(contrato: Contrato, instalacoes: Instalacao[], auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas
      .update(contratos)
      .set(contrato)
      .where(eq(contratos.id, contrato.id))
    const gravacoes = instalacoes.length ? [atualizar, atualizarValores(instalacoes)] : [atualizar]
    await this.banco.gravar(gravacoes, auditoria, NUMERO_REPETIDO)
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
        ...(nova ? [inserirImpressora(this.banco, nova)] : []),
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
      preco_pb = novo.value->>'precoPb', preco_cor = novo.value->>'precoCor'
    FROM json_each(${valores}) AS novo WHERE contrato_impressoras.id = novo.value->>'id'`
}

export function selecionarInstalacoes(banco: Banco) {
  return banco.consultas
    .select({
      ...getTableColumns(contratoImpressoras),
      impressora: sql<string>`${modelos.marca} || ' ' || ${modelos.modelo}`.as('impressora'),
      numeroSerie: sql<string>`${impressoras.numeroSerie}`.as('serie'),
      local: sql<string | null>`${clienteEnderecos.descricao}`.as('local'),
    })
    .from(contratoImpressoras)
    .innerJoin(impressoras, eq(impressoras.id, contratoImpressoras.impressoraId))
    .innerJoin(modelos, eq(modelos.id, impressoras.modeloId))
    .leftJoin(clienteEnderecos, eq(clienteEnderecos.id, contratoImpressoras.enderecoId))
}

type LinhaContrato = typeof contratos.$inferSelect
type LinhaInstalacao = typeof contratoImpressoras.$inferSelect

export function paraContrato({ criadoEm: _, ...contrato }: LinhaContrato): Contrato {
  return contrato
}

export function paraInstalacao(linha: LinhaInstalacao): Instalacao {
  const { contadorInicialPb, contadorInicialCor, contadorFinalPb, contadorFinalCor, ...resto } = linha
  const { franquiaPb, franquiaCor, precoPb, precoCor, ...campos } = resto
  return {
    ...campos,
    contadorInicial: { pb: contadorInicialPb, cor: contadorInicialCor },
    contadorFinal: contadorFinalPb === null ? null : { pb: contadorFinalPb, cor: contadorFinalCor! },
    paginas:
      franquiaPb === null
        ? null
        : { franquiaPb, franquiaCor: franquiaCor!, precoPb: precoPb!, precoCor: precoCor! },
  }
}

export function paraInstalacaoDetalhada(
  linha: LinhaInstalacao & Pick<InstalacaoDetalhada, 'impressora' | 'numeroSerie' | 'local'>,
): InstalacaoDetalhada {
  const { impressora, numeroSerie, local, ...instalacao } = linha
  return { ...paraInstalacao(instalacao), impressora, numeroSerie, local }
}

const SEM_PAGINAS = { franquiaPb: null, franquiaCor: null, precoPb: null, precoCor: null }

function paraLinhaDeInstalacao(instalacao: Instalacao): LinhaInstalacao {
  const { contadorInicial, contadorFinal, paginas, ...campos } = instalacao
  return {
    ...campos,
    ...(paginas ?? SEM_PAGINAS),
    contadorInicialPb: contadorInicial.pb,
    contadorInicialCor: contadorInicial.cor,
    contadorFinalPb: contadorFinal?.pb ?? null,
    contadorFinalCor: contadorFinal?.cor ?? null,
  }
}
