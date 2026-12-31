import type { EntradaEntrega, EntradaNovaOrdem, EntradaOrdem } from '../../shared/contratos/ordem'
import type { Pagina } from '../../shared/contratos/respostas'
import { somar, type NovaCobranca } from '../../shared/dominio/cobranca'
import type { Movimento } from '../../shared/dominio/estoque'
import {
  emAndamento,
  itensDaCobranca,
  variacoesDoEstoque,
  type Ordem,
  type OrdemDetalhada,
  type Peca,
  type ResumoOrdem,
} from '../../shared/dominio/ordem'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { impedirPagamentoFuturo } from './pagamento'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type {
  EfeitosDaOrdem,
  FiltroOrdem,
  GeradorDeId,
  RegistroAuditoria,
  Relogio,
  RepositorioClientes,
  RepositorioEstoque,
  RepositorioOrdens,
} from './portas'

export class CasosDeUsoOrdens {
  constructor(
    private readonly ordens: RepositorioOrdens,
    private readonly clientes: Pick<RepositorioClientes, 'buscar'>,
    private readonly estoque: Pick<RepositorioEstoque, 'buscarVarios'>,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(
    ator: Usuario,
    { busca, situacao, pagina }: { busca?: string; situacao: FiltroOrdem; pagina: number },
  ): Promise<Pagina<ResumoOrdem>> {
    exigirPermissao(ator, 'ordens')
    return montarPagina(await this.ordens.listar({ ...recorteDaPagina(pagina, busca), situacao }), pagina)
  }

  async buscar(ator: Usuario, id: string): Promise<OrdemDetalhada> {
    exigirPermissao(ator, 'ordens')
    const ordem = await this.ordens.buscar(id)
    if (!ordem) throw new ErroAplicacao('nao-encontrado', 'Ordem de serviço não encontrada')
    return ordem
  }

  async abrir(ator: Usuario, dados: EntradaNovaOrdem): Promise<OrdemDetalhada> {
    exigirPermissao(ator, 'ordens')
    const cliente = await this.clientes.buscar(dados.clienteId)
    if (!cliente?.ativo) throw new ErroAplicacao('invalido', 'Escolha um cliente ativo', 'clienteId')
    const ordem = {
      ...dados,
      id: this.novoId(),
      servico: null,
      pecas: [],
      maoDeObraCentavos: 0,
      status: 'aberta' as const,
      abertaEm: this.hoje(),
      entregueEm: null,
      versao: 1,
    }
    await this.ordens.inserir(ordem, auditoria(ator, 'criar', ordem.id, ordem))
    return this.buscar(ator, ordem.id)
  }

  /** As peças saem do estoque ao salvar; as que forem tiradas da ordem voltam. */
  async alterar(ator: Usuario, id: string, { pecas, ...dados }: EntradaOrdem): Promise<OrdemDetalhada> {
    const antes = await this.buscarEmAndamento(ator, id)
    const nomes = new Map(antes.pecas.map((p) => [p.produtoId, p.descricao]))
    const produtos = await this.estoque.buscarVarios(pecas.map((p) => p.produtoId))
    produtos.forEach((p) => nomes.set(p.id, p.nome))
    const usadas = pecas.map((peca, i): Peca => {
      const descricao = nomes.get(peca.produtoId)
      if (!descricao) throw new ErroAplicacao('invalido', 'Escolha a peça', `pecas.${i}.produtoId`)
      return { ...peca, descricao }
    })
    const movimentos = await this.moverPecas(antes, usadas)
    return this.gravar(ator, 'alterar', antes, { ...dados, pecas: usadas }, { movimentos })
  }

  async mudarSituacao(ator: Usuario, id: string, status: 'aberta' | 'pronta'): Promise<OrdemDetalhada> {
    return this.gravar(ator, 'alterar', await this.buscarEmAndamento(ator, id), { status })
  }

  /** Fecha a ordem e, se há valor, cria a cobrança, já paga ou a receber. */
  async entregar(ator: Usuario, id: string, entrega: EntradaEntrega): Promise<OrdemDetalhada> {
    const antes = await this.buscarEmAndamento(ator, id)
    const novaCobranca = this.cobrar(ator, antes, entrega)
    const mudanca = { status: 'entregue' as const, entregueEm: this.hoje() }
    return this.gravar(ator, 'entregar', antes, mudanca, { novaCobranca })
  }

  /** Volta a ordem entregue para "pronta" e desfaz a cobrança que ainda não foi recebida. */
  async reabrir(ator: Usuario, id: string): Promise<OrdemDetalhada> {
    exigirPermissao(ator, 'cobrancas')
    const antes = await this.buscar(ator, id)
    if (antes.status !== 'entregue') throw conflito('Só é possível reabrir uma ordem entregue')
    if (antes.cobranca?.status === 'paga')
      throw conflito('O valor já foi recebido. Desfaça o recebimento em Cobranças antes de reabrir.')
    const cobrancaCancelada = antes.cobranca && {
      id: antes.cobranca.id,
      status: 'cancelada' as const,
      pagamento: null,
      motivoCancelamento: 'Ordem de serviço reaberta',
    }
    const efeitos = { cobrancaCancelada: cobrancaCancelada ?? undefined }
    return this.gravar(ator, 'reabrir', antes, { status: 'pronta', entregueEm: null }, efeitos)
  }

  /** As peças voltam para o estoque. */
  async cancelar(ator: Usuario, id: string): Promise<OrdemDetalhada> {
    const antes = await this.buscarEmAndamento(ator, id)
    const movimentos = await this.moverPecas(antes, [])
    return this.gravar(ator, 'cancelar', antes, { status: 'cancelada' }, { movimentos })
  }

  private async buscarEmAndamento(ator: Usuario, id: string): Promise<OrdemDetalhada> {
    const ordem = await this.buscar(ator, id)
    if (!emAndamento(ordem)) throw conflito(`Esta ordem já foi ${ordem.status}`)
    return ordem
  }

  private async gravar(
    ator: Usuario,
    acao: RegistroAuditoria['acao'],
    detalhada: OrdemDetalhada,
    mudanca: Partial<Ordem>,
    efeitos: EfeitosDaOrdem = {},
  ): Promise<OrdemDetalhada> {
    const { cliente: _cliente, cobranca: _cobranca, ...antes } = detalhada
    const depois = { ...antes, ...mudanca }
    await this.ordens.alterar(depois, efeitos, auditoria(ator, acao, antes.id, { antes, depois }))
    return this.buscar(ator, antes.id)
  }

  /** Um produto já excluído do estoque não tem para onde voltar. */
  private async moverPecas(ordem: Ordem, depois: Peca[]): Promise<Movimento[]> {
    const variacoes = variacoesDoEstoque(ordem.pecas, depois)
    const produtos = await this.estoque.buscarVarios([...variacoes.keys()])
    const saldos = new Map(produtos.map((p) => [p.id, p.saldo]))
    for (const [produtoId, variacao] of variacoes) {
      const saldo = saldos.get(produtoId) ?? 0
      if (saldo + variacao >= 0) continue
      const indice = depois.findLastIndex((p) => p.produtoId === produtoId)
      const { descricao } = depois[indice]!
      throw new ErroAplicacao(
        'conflito',
        saldo ? `Só há ${saldo} de ${descricao} em estoque` : `Não há ${descricao} em estoque`,
        `pecas.${indice}.quantidade`,
      )
    }
    return [...variacoes]
      .filter(([produtoId]) => saldos.has(produtoId))
      .map(([produtoId, quantidade]) => ({
        id: this.novoId(),
        produtoId,
        tipo: quantidade < 0 ? 'saida' : 'entrada',
        quantidade,
        data: this.hoje(),
        origem: `OS ${ordem.numero}`,
      }))
  }

  private cobrar(
    ator: Usuario,
    ordem: Ordem,
    { vencimento, pagamento }: EntradaEntrega,
  ): NovaCobranca | undefined {
    const itens = itensDaCobranca(ordem)
    const totalCentavos = somar(itens)
    if (!totalCentavos) return undefined
    if (pagamento) {
      exigirPermissao(ator, 'cobrancas')
      impedirPagamentoFuturo(pagamento, this.hoje())
    }
    const venceEm = pagamento?.data ?? vencimento
    if (!venceEm) throw new ErroAplicacao('invalido', 'Informe o vencimento', 'vencimento')
    return {
      id: this.novoId(),
      contratoId: null,
      ordemId: ordem.id,
      competencia: null,
      vencimento: venceEm,
      totalCentavos,
      status: pagamento ? 'paga' : 'aberta',
      pagamento,
      motivoCancelamento: null,
      itens,
      instalacaoIds: [],
    }
  }
}

const conflito = (mensagem: string) => new ErroAplicacao('conflito', mensagem)

function auditoria(
  ator: Usuario,
  acao: RegistroAuditoria['acao'],
  entidadeId: string,
  dados: unknown,
): RegistroAuditoria {
  return { usuarioId: ator.id, acao, entidade: 'ordem', entidadeId, dados }
}
