import { and, count, desc, eq, inArray, ne, sql } from 'drizzle-orm'
import {
  andamentoDoPagamento,
  descreverItens,
  totalDaVenda,
  VENDA_NO_BALCAO,
  type Venda,
  type VendaDetalhada,
} from '../../../shared/dominio/venda'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Efeitos, Recorte, RegistroAuditoria, RepositorioVendas } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { buscarVinculos, gravarEfeitos, proximaVersao } from './documento'
import { clientes, cobrancas, vendas } from './tabelas'

const NUMERO_REPETIDO = new ErroAplicacao(
  'conflito',
  'Outra venda foi registrada ao mesmo tempo. Tente de novo.',
)
const JA_MUDOU = new ErroAplicacao('conflito', 'Esta venda acabou de ser cancelada. Recarregue a página.')

/** Encontra pelo cliente, por um produto ou pelo número da venda. */
const TEXTO_DE_BUSCA = sql`coalesce(${clientes.busca}, ${textoDeBusca(VENDA_NO_BALCAO)})
  || ' ' || ${vendas.busca} || ' ' || ${vendas.numero}`

export class RepositorioVendasD1 implements RepositorioVendas {
  constructor(private readonly banco: Banco) {}

  async listar({ busca, limite, pular }: Recorte) {
    const db = this.banco.consultas
    const onde = filtroDeBusca(TEXTO_DE_BUSCA, busca)
    const [linhas, totais] = await db.batch([
      db
        .select({
          venda: vendas,
          clienteNome: sql<string>`coalesce(${clientes.nome}, ${VENDA_NO_BALCAO})`.as('cliente_nome'),
        })
        .from(vendas)
        .leftJoin(clientes, eq(clientes.id, vendas.clienteId))
        .where(onde)
        .orderBy(desc(vendas.numero))
        .limit(limite)
        .offset(pular),
      db
        .select({ total: count() })
        .from(vendas)
        .leftJoin(clientes, eq(clientes.id, vendas.clienteId))
        .where(onde),
    ])
    const cobrancasDe = await this.cobrancasDasVendas(linhas.map((l) => l.venda.id))
    const itens = linhas.map(({ venda, clienteNome }) => {
      const { id, numero, data, canceladaEm } = venda
      const descricao = descreverItens(venda.itens)
      const andamento = andamentoDoPagamento(cobrancasDe.get(id) ?? [])
      const totalCentavos = totalDaVenda(venda)
      return { id, numero, data, canceladaEm, clienteNome, descricao, totalCentavos, andamento }
    })
    return { itens, total: totais[0]!.total }
  }

  async buscar(id: string): Promise<VendaDetalhada | undefined> {
    const linha = await this.banco.consultas.select().from(vendas).where(eq(vendas.id, id)).get()
    if (!linha) return undefined
    const { busca: _busca, criadoEm: _criado, ...venda } = linha
    const referencia = { clienteId: venda.clienteId, cobrancaDe: cobrancas.vendaId, id }
    return { ...venda, ...(await buscarVinculos(this.banco, referencia)) }
  }

  private async cobrancasDasVendas(ids: string[]) {
    const linhas = await this.banco.consultas
      .select({ vendaId: cobrancas.vendaId, status: cobrancas.status, vencimento: cobrancas.vencimento })
      .from(cobrancas)
      .where(and(inArray(cobrancas.vendaId, ids), ne(cobrancas.status, 'cancelada')))
      .orderBy(cobrancas.vencimento)
    return Map.groupBy(linhas, (c) => c.vendaId)
  }

  async proximoNumero() {
    const linha = await this.banco.consultas
      .select({ numero: sql<number>`coalesce(max(${vendas.numero}), 0) + 1` })
      .from(vendas)
      .get()
    return linha!.numero
  }

  async inserir(venda: Venda, efeitos: Efeitos, auditoria: RegistroAuditoria) {
    const busca = textoDeBusca(...venda.itens.map((i) => i.descricao))
    const inserir = this.banco.consultas.insert(vendas).values({ ...venda, busca })
    await this.banco.gravar([inserir, ...gravarEfeitos(this.banco, efeitos)], auditoria, NUMERO_REPETIDO)
  }

  async alterar({ id, versao, canceladaEm }: Venda, efeitos: Efeitos, auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas
      .update(vendas)
      .set({ canceladaEm, versao: proximaVersao(vendas.versao, versao) })
      .where(eq(vendas.id, id))
    await this.banco.gravar([atualizar, ...gravarEfeitos(this.banco, efeitos)], auditoria, JA_MUDOU)
  }
}
