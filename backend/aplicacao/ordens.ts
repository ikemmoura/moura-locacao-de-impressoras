import type { EntradaRecebimento } from '../../shared/contratos/cobranca'
import type { EntradaNovaOrdem, EntradaOrdem } from '../../shared/contratos/ordem'
import type { Pagina } from '../../shared/contratos/respostas'
import type { Item } from '../../shared/dominio/item'
import {
  emAndamento,
  itensDaCobranca,
  type Ordem,
  type OrdemDetalhada,
  type ResumoOrdem,
} from '../../shared/dominio/ordem'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import type { ItensDoEstoque } from './itens'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import { cancelarCobrancas, montarCobrancas } from './recebimento'
import type {
  Efeitos,
  FiltroOrdem,
  GeradorDeId,
  RegistroAuditoria,
  Relogio,
  RepositorioClientes,
  RepositorioOrdens,
} from './portas'

export class CasosDeUsoOrdens {
  constructor(
    private readonly ordens: RepositorioOrdens,
    private readonly clientes: Pick<RepositorioClientes, 'buscar'>,
    private readonly itens: ItensDoEstoque,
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
    const usadas = await this.itens.descrever(pecas, 'pecas', antes.pecas)
    const movimentos = await this.moverPecas(antes, usadas)
    return this.gravar(ator, 'alterar', antes, { ...dados, pecas: usadas }, { movimentos })
  }

  async mudarSituacao(ator: Usuario, id: string, status: 'aberta' | 'pronta'): Promise<OrdemDetalhada> {
    return this.gravar(ator, 'alterar', await this.buscarEmAndamento(ator, id), { status })
  }

  /** Fecha a ordem e, se há valor, cria a cobrança, já paga ou a receber. */
  async entregar(ator: Usuario, id: string, entrega: EntradaRecebimento): Promise<OrdemDetalhada> {
    const antes = await this.buscarEmAndamento(ator, id)
    const novasCobrancas = montarCobrancas(ator, {
      novoId: this.novoId,
      origem: { ordemId: id },
      itens: itensDaCobranca(antes),
      recebimento: entrega,
      hoje: this.hoje(),
    })
    const mudanca = { status: 'entregue' as const, entregueEm: this.hoje() }
    return this.gravar(ator, 'entregar', antes, mudanca, { novasCobrancas })
  }

  /** Volta a ordem entregue para "pronta" e desfaz a cobrança que ainda não foi recebida. */
  async reabrir(ator: Usuario, id: string): Promise<OrdemDetalhada> {
    exigirPermissao(ator, 'cobrancas')
    const antes = await this.buscar(ator, id)
    if (antes.status !== 'entregue') throw conflito('Só é possível reabrir uma ordem entregue')
    if (antes.cobranca?.status === 'paga')
      throw conflito('O valor já foi recebido. Desfaça o recebimento em Cobranças antes de reabrir.')
    const { cobranca } = antes
    const efeitos = {
      cobrancasCanceladas: cancelarCobrancas(cobranca ? [cobranca] : [], 'Ordem de serviço reaberta'),
    }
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
    efeitos: Efeitos = {},
  ): Promise<OrdemDetalhada> {
    const { cliente: _cliente, cobranca: _cobranca, ...antes } = detalhada
    const depois = { ...antes, ...mudanca }
    await this.ordens.alterar(depois, efeitos, auditoria(ator, acao, antes.id, { antes, depois }))
    return this.buscar(ator, antes.id)
  }

  private moverPecas(ordem: Ordem, depois: Item[]) {
    return this.itens.mover({ antes: ordem.pecas, depois, origem: `OS ${ordem.numero}`, lista: 'pecas' })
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
