import type { Pagina, ResultadoImportacao } from '../../shared/contratos/respostas'
import { separarRepetidos } from '../../shared/dominio/importacao'
import type { Impressora } from '../../shared/dominio/impressora'
import {
  chaveDoModelo,
  comSerie,
  juntarModelos,
  nomeDoModelo,
  semSerie,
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
    private readonly impressoras: Pick<RepositorioImpressoras, 'listar'>,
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

  /** As máquinas do modelo que já têm número de série. */
  async impressorasDo(id: string, filtro: { livre?: boolean; pagina: number }): Promise<Pagina<Impressora>> {
    const recorte = recorteDaPagina(filtro.pagina)
    return montarPagina(
      await this.impressoras.listar({ ...recorte, modeloId: id, livre: filtro.livre }),
      filtro.pagina,
    )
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
    const minimo = comSerie(antes)
    if (dados.quantidade < minimo)
      throw new ErroAplicacao(
        'invalido',
        `Já há ${minimo} com número de série. Para tirar uma delas, mude o status dela para Baixada.`,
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

/** Um número de série novo só pode ser de uma máquina que está na quantidade do modelo. */
export async function exigirMaquinaSemSerie(
  modelos: Pick<RepositorioModelos, 'buscar'>,
  modeloId: string,
): Promise<Modelo> {
  const modelo = await modelos.buscar(modeloId)
  if (!modelo) throw new ErroAplicacao('invalido', 'Escolha o modelo', 'modeloId')
  if (semSerie(modelo) <= 0)
    throw new ErroAplicacao(
      'conflito',
      `Todas as ${nomeDoModelo(modelo)} (${modelo.quantidade}) já têm número de série. Confira o número ou aumente a quantidade em Impressoras.`,
      'numeroSerie',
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
