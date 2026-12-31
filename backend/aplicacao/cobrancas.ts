import type { ContratoDoMes, Pagina, ResultadoGeracao } from '../../shared/contratos/respostas'
import {
  calcularCobranca,
  somar,
  vencimentoDe,
  type Cobranca,
  type CobrancaDetalhada,
  type NovaCobranca,
  type ResumoCobranca,
} from '../../shared/dominio/cobranca'
import { type Pagamento, type Situacao } from '../../shared/dominio/pagamento'
import { competenciaDe } from '../../shared/dominio/data'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { impedirPagamentoFuturo } from './pagamento'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type {
  GeradorDeId,
  RegistroAuditoria,
  Relogio,
  RepositorioCobrancas,
  RepositorioLeituras,
} from './portas'

export class CasosDeUsoCobrancas {
  constructor(
    private readonly cobrancas: RepositorioCobrancas,
    private readonly leituras: Pick<RepositorioLeituras, 'doMes'>,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(
    ator: Usuario,
    filtro: { busca?: string; competencia?: string; situacao?: Situacao; pagina: number },
  ): Promise<Pagina<ResumoCobranca>> {
    exigirPermissao(ator, 'cobrancas')
    const { pagina, busca, competencia, situacao } = filtro
    const recorte = recorteDaPagina(pagina, busca)
    return montarPagina(
      await this.cobrancas.listar({ ...recorte, competencia, situacao, hoje: this.hoje() }),
      pagina,
    )
  }

  /** O mês de cada cliente, em ordem alfabética. As cobranças canceladas ficam de fora. */
  async doMes(ator: Usuario, competencia: string): Promise<ContratoDoMes[]> {
    exigirPermissao(ator, 'cobrancas')
    const [aCobrar, cobrancas, leituras] = await Promise.all([
      this.cobrancas.contratosACobrar(competencia),
      this.cobrancas.validasDoMes(competencia),
      this.leituras.doMes(competencia),
    ])
    const leituraDe = new Map(leituras.map((l) => [l.instalacaoId, l]))
    const cobrancasDe = Map.groupBy(cobrancas, (c) => c.contratoId)
    const contratos = aCobrar.map((contrato) => ({
      contratoId: contrato.id,
      contratoNumero: contrato.numero,
      clienteNome: contrato.clienteNome,
      impressoras: calcularCobranca(contrato, competencia).map((i) => ({
        ...i,
        leitura: leituraDe.get(i.instalacaoIds.at(-1)!) ?? null,
      })),
      cobrancas: cobrancasDe.get(contrato.id) ?? [],
    }))
    return contratos.toSorted(
      (a, b) => a.clienteNome.localeCompare(b.clienteNome, 'pt-BR') || a.contratoNumero - b.contratoNumero,
    )
  }

  async buscar(ator: Usuario, id: string): Promise<CobrancaDetalhada> {
    exigirPermissao(ator, 'cobrancas')
    const cobranca = await this.cobrancas.buscar(id)
    if (!cobranca) throw new ErroAplicacao('nao-encontrado', 'Cobrança não encontrada')
    return cobranca
  }

  /** Cobra as impressoras prontas que ainda não foram cobradas no mês. Pode ser repetida sem duplicar. */
  async gerar(ator: Usuario, competencia: string): Promise<ResultadoGeracao> {
    exigirPermissao(ator, 'cobrancas')
    if (competencia > competenciaDe(this.hoje()))
      throw new ErroAplicacao('invalido', 'Este mês ainda não começou')
    const novas: NovaCobranca[] = []
    for (const contrato of await this.cobrancas.contratosACobrar(competencia)) {
      const prontas = calcularCobranca(contrato, competencia).filter((i) => !i.motivo)
      const itens = prontas.flatMap((i) => i.itens)
      if (itens.length)
        novas.push({
          id: this.novoId(),
          contratoId: contrato.id,
          ordemId: null,
          vendaId: null,
          competencia,
          vencimento: vencimentoDe(competencia, contrato.diaVencimento),
          parcela: 1,
          parcelas: 1,
          totalCentavos: somar(itens),
          status: 'aberta',
          pagamento: null,
          motivoCancelamento: null,
          itens,
          instalacaoIds: prontas.flatMap((i) => i.instalacaoIds),
        })
    }
    if (novas.length)
      await this.cobrancas.inserir(novas, {
        usuarioId: ator.id,
        acao: 'criar',
        entidade: 'cobranca',
        entidadeId: null,
        dados: { competencia, ids: novas.map((c) => c.id) },
      })
    return { geradas: novas.length }
  }

  async receber(ator: Usuario, id: string, pagamento: Pagamento): Promise<CobrancaDetalhada> {
    impedirPagamentoFuturo(pagamento, this.hoje())
    return this.mudar(ator, id, 'aberta', 'receber', { status: 'paga', pagamento })
  }

  async reabrir(ator: Usuario, id: string): Promise<CobrancaDetalhada> {
    return this.mudar(ator, id, 'paga', 'reabrir', { status: 'aberta', pagamento: null })
  }

  async cancelar(ator: Usuario, id: string, motivoCancelamento: string): Promise<CobrancaDetalhada> {
    return this.mudar(ator, id, 'aberta', 'cancelar', { status: 'cancelada', motivoCancelamento })
  }

  private async mudar(
    ator: Usuario,
    id: string,
    exigido: Cobranca['status'],
    acao: RegistroAuditoria['acao'],
    mudanca: Partial<Cobranca>,
  ): Promise<CobrancaDetalhada> {
    const antes = await this.buscar(ator, id)
    if (antes.status !== exigido)
      throw new ErroAplicacao('conflito', `Só é possível ${acao} uma cobrança ${exigido}`)
    const depois = { ...antes, ...mudanca }
    await this.cobrancas.alterar(depois, {
      usuarioId: ator.id,
      acao,
      entidade: 'cobranca',
      entidadeId: id,
      dados: { antes, depois },
    })
    return depois
  }
}
