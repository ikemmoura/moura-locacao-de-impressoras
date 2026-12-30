import type { Pagina, ResultadoImportacao } from '../../shared/contratos/respostas'
import {
  chaveCliente,
  chavesDeClienteCadastrado,
  type Cliente,
  type DadosCliente,
  type ResumoCliente,
} from '../../shared/dominio/cliente'
import { separarRepetidos } from '../../shared/dominio/importacao'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, RepositorioClientes, RepositorioContratos } from './portas'

export class CasosDeUsoClientes {
  constructor(
    private readonly clientes: RepositorioClientes,
    private readonly contratos: Pick<RepositorioContratos, 'clienteTemContratoAtivo'>,
    private readonly novoId: GeradorDeId,
  ) {}

  async listar(filtro: { busca?: string; ativo?: boolean; pagina: number }): Promise<Pagina<ResumoCliente>> {
    const recorte = recorteDaPagina(filtro.pagina, filtro.busca)
    return montarPagina(await this.clientes.listar({ ...recorte, ativo: filtro.ativo }), filtro.pagina)
  }

  async buscar(id: string): Promise<Cliente> {
    const cliente = await this.clientes.buscar(id)
    if (!cliente) throw new ErroAplicacao('nao-encontrado', 'Cliente não encontrado')
    return cliente
  }

  async cadastrar(ator: Usuario, dados: DadosCliente): Promise<Cliente> {
    exigirPermissao(ator, 'clientes')
    const cliente = this.montar(this.novoId(), dados)
    await this.clientes.inserir([cliente], {
      usuarioId: ator.id,
      acao: 'criar',
      entidade: 'cliente',
      entidadeId: cliente.id,
      dados: cliente,
    })
    return cliente
  }

  async alterar(ator: Usuario, id: string, dados: DadosCliente): Promise<Cliente> {
    exigirPermissao(ator, 'clientes')
    const antes = await this.buscar(id)
    if (antes.ativo && !dados.ativo && (await this.contratos.clienteTemContratoAtivo(id)))
      throw new ErroAplicacao('conflito', 'Encerre os contratos deste cliente antes de desativá-lo', 'ativo')
    const depois = this.montar(id, dados, antes)
    await this.clientes.alterar(depois, {
      usuarioId: ator.id,
      acao: 'alterar',
      entidade: 'cliente',
      entidadeId: id,
      dados: { antes, depois },
    })
    return depois
  }

  async importar(ator: Usuario, linhas: DadosCliente[]): Promise<ResultadoImportacao> {
    exigirPermissao(ator, 'importacao')
    const cadastrados = (await this.clientes.identificacoes()).flatMap(chavesDeClienteCadastrado)
    const { novos, repetidos } = separarRepetidos(linhas, cadastrados, chaveCliente)
    const clientes = novos.map((dados) => this.montar(this.novoId(), dados))
    if (clientes.length)
      await this.clientes.inserir(clientes, {
        usuarioId: ator.id,
        acao: 'importar',
        entidade: 'cliente',
        entidadeId: null,
        dados: { ids: clientes.map((c) => c.id) },
      })
    return { inseridos: clientes.length, repetidos: repetidos.map((r) => r.nome) }
  }

  private montar(id: string, dados: DadosCliente, antes?: Cliente): Cliente {
    return {
      ...dados,
      id,
      contatos: this.identificar(dados.contatos, antes?.contatos),
      enderecos: this.identificar(dados.enderecos, antes?.enderecos),
    }
  }

  /** Só mantém o id de itens que já eram deste cliente; qualquer outro recebe um id novo. */
  private identificar<T extends { id?: string }>(itens: T[], anteriores: { id: string }[] = []) {
    const disponiveis = new Set(anteriores.map((a) => a.id))
    return itens.map((item) => ({
      ...item,
      id: item.id && disponiveis.delete(item.id) ? item.id : this.novoId(),
    }))
  }
}
