import type { Pagina, ResultadoGeracao } from '../../shared/contratos/respostas'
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
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, RegistroAuditoria, Relogio, RepositorioCobrancas } from './portas'

export class CasosDeUsoCobrancas {
  constructor(
    private readonly cobrancas: RepositorioCobrancas,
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
    const pendencias: ResultadoGeracao['pendencias'] = []
    for (const contrato of await this.cobrancas.contratosACobrar(competencia)) {
      const { itens, instalacaoIds, pendencias: doContrato } = calcularCobranca(contrato, competencia)
      const { id: contratoId, numero: contratoNumero, clienteNome } = contrato
      pendencias.push(...doContrato.map((p) => ({ ...p, contratoId, contratoNumero, clienteNome })))
      if (itens.length)
        novas.push({
          id: this.novoId(),
          contratoId,
          competencia,
          vencimento: vencimentoDe(competencia, contrato.diaVencimento),
          totalCentavos: somar(itens),
          status: 'aberta',
          pagamento: null,
          motivoCancelamento: null,
          itens,
          instalacaoIds,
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
    return { geradas: novas.length, pendencias }
  }

  async receber(ator: Usuario, id: string, pagamento: Pagamento): Promise<CobrancaDetalhada> {
    if (pagamento.data > this.hoje())
      throw new ErroAplicacao('invalido', 'A data do pagamento não pode ser futura', 'data')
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
