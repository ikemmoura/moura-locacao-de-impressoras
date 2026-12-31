import { and, count, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import { totalDaOrdem, type Ordem, type OrdemDetalhada } from '../../../shared/dominio/ordem'
import { ErroAplicacao } from '../../aplicacao/erros'
import type {
  EfeitosDaOrdem,
  FiltroOrdem,
  Recorte,
  RegistroAuditoria,
  RepositorioOrdens,
} from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { alterarCobranca, inserirCobrancas, paraCobranca } from './repositorio-cobrancas'
import { aplicarMovimentos } from './repositorio-estoque'
import { clienteEnderecos, clientes, cobrancas, ordens } from './tabelas'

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
    const db = this.banco.consultas
    const daOrdem = db.select({ id: ordens.clienteId }).from(ordens).where(eq(ordens.id, id))
    const [linhas, donos, enderecos, cobradas] = await db.batch([
      db.select().from(ordens).where(eq(ordens.id, id)),
      db.select().from(clientes).where(inArray(clientes.id, daOrdem)),
      db.select().from(clienteEnderecos).where(inArray(clienteEnderecos.clienteId, daOrdem)),
      db
        .select()
        .from(cobrancas)
        .where(and(eq(cobrancas.ordemId, id), ne(cobrancas.status, 'cancelada'))),
    ])
    if (!linhas[0]) return undefined
    const { busca: _busca, criadoEm: _criado, ...ordem } = linhas[0]
    const { nome, documento, telefone } = donos[0]!
    return {
      ...ordem,
      cliente: { nome, documento, telefone, enderecos: enderecos.map(({ clienteId: _, ...e }) => e) },
      cobranca: cobradas[0] ? paraCobranca(cobradas[0]) : null,
    }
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

  async alterar(ordem: Ordem, efeitos: EfeitosDaOrdem, auditoria: RegistroAuditoria) {
    const { movimentos = [], novaCobranca, cobrancaCancelada } = efeitos
    const { versao, ...campos } = ordem
    const atualizar = this.banco.consultas
      .update(ordens)
      .set({
        ...campos,
        busca: buscaDe(ordem),
        versao: sql`iif(${ordens.versao} = ${versao}, ${ordens.versao} + 1, 0)`,
      })
      .where(eq(ordens.id, ordem.id))
    await this.banco.gravar(
      [
        atualizar,
        ...aplicarMovimentos(movimentos),
        ...(novaCobranca ? [inserirCobrancas([novaCobranca])] : []),
        ...(cobrancaCancelada ? alterarCobranca(this.banco, cobrancaCancelada) : []),
      ],
      auditoria,
      JA_MUDOU,
    )
  }
}

const buscaDe = (o: Pick<Ordem, 'equipamento' | 'numeroSerie'>) => textoDeBusca(o.equipamento, o.numeroSerie)

function filtroDeSituacao(situacao: FiltroOrdem) {
  if (situacao === 'todas') return undefined
  return situacao === 'andamento' ? EM_ANDAMENTO : eq(ordens.status, situacao)
}
