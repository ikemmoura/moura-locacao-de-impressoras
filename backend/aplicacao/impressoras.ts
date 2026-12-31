import type { Pagina } from '../../shared/contratos/respostas'
import type { DadosImpressora, Impressora } from '../../shared/dominio/impressora'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { exigirMaquinaSemSerie } from './modelos'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, RepositorioContratos, RepositorioImpressoras, RepositorioModelos } from './portas'

/** Máquinas com número de série. A quantidade de cada modelo fica em `modelos.ts`. */
export class CasosDeUsoImpressoras {
  constructor(
    private readonly impressoras: RepositorioImpressoras,
    private readonly modelos: Pick<RepositorioModelos, 'buscar'>,
    private readonly contratos: Pick<RepositorioContratos, 'impressoraEstaInstalada'>,
    private readonly novoId: GeradorDeId,
  ) {}

  async listar(filtro: { busca?: string; pagina: number }): Promise<Pagina<Impressora>> {
    return montarPagina(
      await this.impressoras.listar(recorteDaPagina(filtro.pagina, filtro.busca)),
      filtro.pagina,
    )
  }

  async buscar(id: string): Promise<Impressora> {
    const impressora = await this.impressoras.buscar(id)
    if (!impressora) throw new ErroAplicacao('nao-encontrado', 'Impressora não encontrada')
    return impressora
  }

  /** Informa o número de série de uma máquina que ainda não foi para um contrato. */
  async identificar(
    ator: Usuario,
    { modeloId, ...dados }: DadosImpressora & { modeloId: string },
  ): Promise<Impressora> {
    exigirPermissao(ator, 'impressoras')
    const { marca, modelo, colorida } = await exigirMaquinaSemSerie(this.modelos, modeloId)
    const impressora = { ...dados, id: this.novoId(), modeloId, marca, modelo, colorida }
    await this.impressoras.inserir(impressora, {
      usuarioId: ator.id,
      acao: 'criar',
      entidade: 'impressora',
      entidadeId: impressora.id,
      dados: impressora,
    })
    return impressora
  }

  async alterar(ator: Usuario, id: string, dados: DadosImpressora): Promise<Impressora> {
    exigirPermissao(ator, 'impressoras')
    const antes = await this.buscar(id)
    const mudouStatus = antes.status !== dados.status
    if (mudouStatus && (await this.contratos.impressoraEstaInstalada(id)))
      throw new ErroAplicacao(
        'conflito',
        'Esta impressora está em um contrato. Faça a retirada por lá.',
        'status',
      )
    const depois = { ...antes, ...dados }
    await this.impressoras.alterar(depois, {
      usuarioId: ator.id,
      acao: 'alterar',
      entidade: 'impressora',
      entidadeId: id,
      dados: { antes, depois },
    })
    return depois
  }
}
