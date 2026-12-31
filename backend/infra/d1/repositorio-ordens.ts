import { and, count, desc, eq, inArray, sql } from 'drizzle-orm'
import { totalDaOrdem, type Ordem, type OrdemDetalhada } from '../../../shared/dominio/ordem'
import { ErroAplicacao } from '../../aplicacao/erros'
import type {
  Efeitos,
  FiltroOrdem,
  Recorte,
  RegistroAuditoria,
  RepositorioOrdens,
} from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { buscarVinculos, gravarEfeitos, proximaVersao } from './documento'
import { clientes, cobrancas, ordens } from './tabelas'

const NUMERO_REPETIDO = new ErroAplicacao('conflito', 'Outra ordem foi aberta ao mesmo tempo. Tente de novo.')
const JA_MUDOU = new ErroAplicacao(
  'conflito',
  'Esta ordem acabou de ser alterada por outra pessoa. Recarregue a página.',
)

/** Encontra pelo cliente, equipamento, número de série ou número da ordem. */
const TEXTO_DE_BUSCA = sql`${clientes.busca} || ' ' || ${ordens.busca} || ' ' || ${ordens.numero}`
const EM_ANDAMENTO = inArray(ordens.status, ['aberta', 'pronta'])

export class RepositorioOrdensD1 implements RepositorioOrdens {
  constructor(private readonly banco: Banco) {}

  async listar({ busca, situacao, limite, pular }: Recorte & { situacao: FiltroOrdem }) {
    const db = this.banco.consultas
    const onde = and(filtroDeBusca(TEXTO_DE_BUSCA, busca), filtroDeSituacao(situacao))
    const [linhas, totais] = await db.batch([
      db
        .select({ ordem: ordens, clienteNome: sql<string>`${clientes.nome}`.as('cliente_nome') })
        .from(ordens)
        .innerJoin(clientes, eq(clientes.id, ordens.clienteId))
        .where(onde)
        .orderBy(desc(ordens.numero))
        .limit(limite)
        .offset(pular),
      db
        .select({ total: count() })
        .from(ordens)
        .innerJoin(clientes, eq(clientes.id, ordens.clienteId))
        .where(onde),
    ])
    const itens = linhas.map(({ ordem, clienteNome }) => {
      const { id, numero, equipamento, status, abertaEm } = ordem
      return { id, numero, equipamento, status, abertaEm, clienteNome, totalCentavos: totalDaOrdem(ordem) }
    })
    return { itens, total: totais[0]!.total }
  }

  async buscar(id: string): Promise<OrdemDetalhada | undefined> {
    const linha = await this.banco.consultas.select().from(ordens).where(eq(ordens.id, id)).get()
    if (!linha) return undefined
    const { busca: _busca, criadoEm: _criado, ...ordem } = linha
    const referencia = { clienteId: ordem.clienteId, cobrancaDe: cobrancas.ordemId, id }
    const { cliente, cobrancas: validas } = await buscarVinculos(this.banco, referencia)
    return { ...ordem, cliente: cliente!, cobranca: validas[0] ?? null }
  }

  async contarEmAndamento() {
    const linha = await this.banco.consultas.select({ total: count() }).from(ordens).where(EM_ANDAMENTO).get()
    return linha!.total
  }

  async inserir(ordem: Omit<Ordem, 'numero'>, auditoria: RegistroAuditoria) {
    const inserir = this.banco.consultas.insert(ordens).values({
      ...ordem,
      busca: buscaDe(ordem),
      numero: sql`(SELECT coalesce(max(numero), 0) + 1 FROM ordens)`,
    })
    await this.banco.gravar([inserir], auditoria, NUMERO_REPETIDO)
  }

  async alterar(ordem: Ordem, efeitos: Efeitos, auditoria: RegistroAuditoria) {
    const { versao, ...campos } = ordem
    const atualizar = this.banco.consultas
      .update(ordens)
      .set({
        ...campos,
        busca: buscaDe(ordem),
        versao: proximaVersao(ordens.versao, versao),
      })
      .where(eq(ordens.id, ordem.id))
    await this.banco.gravar([atualizar, ...gravarEfeitos(this.banco, efeitos)], auditoria, JA_MUDOU)
  }
}

const buscaDe = (o: Pick<Ordem, 'equipamento' | 'numeroSerie'>) => textoDeBusca(o.equipamento, o.numeroSerie)

function filtroDeSituacao(situacao: FiltroOrdem) {
  if (situacao === 'todas') return undefined
  return situacao === 'andamento' ? EM_ANDAMENTO : eq(ordens.status, situacao)
}
