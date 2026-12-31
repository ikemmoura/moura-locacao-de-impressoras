import type { Pagina, ResultadoImportacao } from '../../shared/contratos/respostas'
import { separarRepetidos } from '../../shared/dominio/importacao'
import {
  chaveDoModelo,
  disponiveis,
  juntarModelos,
  nomeDoModelo,
  type DadosModelo,
  type Modelo,
} from '../../shared/dominio/modelo'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, RegistroAuditoria, RepositorioImpressoras, RepositorioModelos } from './portas'

export class CasosDeUsoModelos {
  constructor(
    private readonly modelos: RepositorioModelos,
    private readonly impressoras: Pick<RepositorioImpressoras, 'seriesLivres'>,
    private readonly novoId: GeradorDeId,
  ) {}

  async listar(filtro: { busca?: string; pagina: number }): Promise<Pagina<Modelo>> {
    return montarPagina(
      await this.modelos.listar(recorteDaPagina(filtro.pagina, filtro.busca)),
      filtro.pagina,
    )
  }

  async buscar(id: string): Promise<Modelo> {
    const modelo = await this.modelos.buscar(id)
    if (!modelo) throw new ErroAplicacao('nao-encontrado', 'Modelo não encontrado')
    return modelo
  }

  /** Números de série das máquinas do modelo que voltaram de um contrato. */
  seriesLivres(id: string): Promise<string[]> {
    return this.impressoras.seriesLivres(id)
  }

  async cadastrar(ator: Usuario, dados: DadosModelo): Promise<Modelo> {
    exigirPermissao(ator, 'impressoras')
    const modelo = { ...dados, id: this.novoId() }
    await this.modelos.inserir([modelo], auditoria(ator, 'criar', modelo.id, modelo))
    return this.buscar(modelo.id)
  }

  async alterar(ator: Usuario, id: string, dados: DadosModelo): Promise<Modelo> {
    exigirPermissao(ator, 'impressoras')
    const antes = await this.buscar(id)
    if (dados.quantidade < antes.locadas)
      throw new ErroAplicacao(
        'invalido',
        `Você tem ${antes.locadas} em contratos. A quantidade não pode ser menor.`,
        'quantidade',
      )
    const depois = { ...dados, id }
    await this.modelos.alterar(depois, auditoria(ator, 'alterar', id, { antes, depois }))
    return this.buscar(id)
  }

  async importar(ator: Usuario, linhas: DadosModelo[]): Promise<ResultadoImportacao> {
    exigirPermissao(ator, 'importacao')
    const { novos, repetidos } = separarRepetidos(
      juntarModelos(linhas),
      (await this.modelos.nomes()).map(chaveDoModelo),
      chaveDoModelo,
    )
    const modelos = novos.map((dados) => ({ ...dados, id: this.novoId() }))
    if (modelos.length)
      await this.modelos.inserir(
        modelos,
        auditoria(ator, 'importar', null, { ids: modelos.map((m) => m.id) }),
      )
    return { inseridos: modelos.length, repetidos: repetidos.map(nomeDoModelo) }
  }
}

/** Só entra em um contrato uma máquina que sobra na quantidade do modelo, fora as já `reservadas`. */
export function exigirDisponivel(modelo: Modelo | undefined, reservadas: number): Modelo {
  if (!modelo) throw new ErroAplicacao('invalido', 'Escolha o modelo', 'modeloId')
  if (disponiveis(modelo) <= reservadas)
    throw new ErroAplicacao(
      'conflito',
      `Não há ${nomeDoModelo(modelo)} disponível. Se você tem mais, aumente a quantidade em Estoque.`,
      'modeloId',
    )
  return modelo
}

function auditoria(
  ator: Usuario,
  acao: RegistroAuditoria['acao'],
  entidadeId: string | null,
  dados: unknown,
): RegistroAuditoria {
  return { usuarioId: ator.id, acao, entidade: 'modelo', entidadeId, dados }
}
