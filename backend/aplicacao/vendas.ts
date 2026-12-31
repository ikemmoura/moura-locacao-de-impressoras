import type { Pagina } from '../../shared/contratos/respostas'
import type { EntradaVenda } from '../../shared/contratos/venda'
import type { Usuario } from '../../shared/dominio/usuario'
import {
  itensDaCobrancaDaVenda,
  totalDaVenda,
  type ResumoVenda,
  type VendaDetalhada,
} from '../../shared/dominio/venda'
import { ErroAplicacao } from './erros'
import type { ItensDoEstoque } from './itens'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type {
  GeradorDeId,
  RegistroAuditoria,
  Relogio,
  RepositorioClientes,
  RepositorioVendas,
} from './portas'
import { cancelarCobrancas, montarCobrancas } from './recebimento'

const LISTA = 'itens'
const origemDe = (numero: number) => `Venda ${numero}`

export class CasosDeUsoVendas {
  constructor(
    private readonly vendas: RepositorioVendas,
    private readonly clientes: Pick<RepositorioClientes, 'buscar'>,
    private readonly itens: ItensDoEstoque,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(
    ator: Usuario,
    { busca, pagina }: { busca?: string; pagina: number },
  ): Promise<Pagina<ResumoVenda>> {
    exigirPermissao(ator, 'vendas')
    return montarPagina(await this.vendas.listar(recorteDaPagina(pagina, busca)), pagina)
  }

  async buscar(ator: Usuario, id: string): Promise<VendaDetalhada> {
    exigirPermissao(ator, 'vendas')
    const venda = await this.vendas.buscar(id)
    if (!venda) throw new ErroAplicacao('nao-encontrado', 'Venda não encontrada')
    return venda
  }

  /** De uma vez: a venda, a saída do estoque e as cobranças, já pagas ou a receber. */
  async registrar(ator: Usuario, dados: EntradaVenda): Promise<VendaDetalhada> {
    exigirPermissao(ator, 'vendas')
    await this.conferirCliente(dados)
    const venda = {
      id: this.novoId(),
      numero: await this.vendas.proximoNumero(),
      clienteId: dados.clienteId,
      itens: await this.itens.descrever(dados.itens, LISTA),
      descontoCentavos: dados.descontoCentavos,
      data: this.hoje(),
      canceladaEm: null,
      versao: 1,
    }
    if (totalDaVenda(venda) < 0)
      throw new ErroAplicacao('invalido', 'O desconto é maior que o total', 'descontoCentavos')
    const efeitos = {
      movimentos: await this.itens.mover({
        antes: [],
        depois: venda.itens,
        origem: origemDe(venda.numero),
        lista: LISTA,
      }),
      novasCobrancas: montarCobrancas(ator, {
        novoId: this.novoId,
        origem: { vendaId: venda.id },
        itens: itensDaCobrancaDaVenda(venda),
        recebimento: dados,
        parcelas: dados.parcelas,
        hoje: this.hoje(),
      }),
    }
    await this.vendas.inserir(venda, efeitos, auditoria(ator, 'criar', venda.id, venda))
    return this.buscar(ator, venda.id)
  }

  /** Os produtos voltam para o estoque, e o valor sai das cobranças, mesmo se já foi recebido. */
  async cancelar(ator: Usuario, id: string): Promise<VendaDetalhada> {
    const { cliente: _cliente, cobrancas, ...venda } = await this.buscar(ator, id)
    if (venda.canceladaEm) throw new ErroAplicacao('conflito', 'Esta venda já foi cancelada')
    const efeitos = {
      movimentos: await this.itens.mover({
        antes: venda.itens,
        depois: [],
        origem: origemDe(venda.numero),
        lista: LISTA,
      }),
      cobrancasCanceladas: cancelarCobrancas(cobrancas, 'Venda cancelada'),
    }
    const cancelada = { ...venda, canceladaEm: this.hoje() }
    // Os pagamentos apagados das cobranças ficam guardados na auditoria.
    await this.vendas.alterar(cancelada, efeitos, auditoria(ator, 'cancelar', id, { venda, cobrancas }))
    return this.buscar(ator, id)
  }

  private async conferirCliente({ clienteId, pagamento }: EntradaVenda) {
    if (!clienteId) {
      if (pagamento) return
      throw new ErroAplicacao('invalido', 'Escolha o cliente que vai pagar depois', 'clienteId')
    }
    const cliente = await this.clientes.buscar(clienteId)
    if (!cliente?.ativo) throw new ErroAplicacao('invalido', 'Escolha um cliente ativo', 'clienteId')
  }
}

function auditoria(
  ator: Usuario,
  acao: RegistroAuditoria['acao'],
  entidadeId: string,
  dados: unknown,
): RegistroAuditoria {
  return { usuarioId: ator.id, acao, entidade: 'venda', entidadeId, dados }
}
