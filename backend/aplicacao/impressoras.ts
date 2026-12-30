import type { Pagina, ResultadoImportacao } from '../../shared/contratos/respostas'
import { separarRepetidos } from '../../shared/dominio/importacao'
import type { DadosImpressora, Impressora, StatusImpressora } from '../../shared/dominio/impressora'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, RepositorioContratos, RepositorioImpressoras } from './portas'

export class CasosDeUsoImpressoras {
  constructor(
    private readonly impressoras: RepositorioImpressoras,
    private readonly contratos: Pick<RepositorioContratos, 'impressoraEstaInstalada'>,
    private readonly novoId: GeradorDeId,
  ) {}

  async listar(filtro: {
    busca?: string
    status?: StatusImpressora
    livre?: boolean
    pagina: number
  }): Promise<Pagina<Impressora>> {
    const recorte = recorteDaPagina(filtro.pagina, filtro.busca)
    return montarPagina(
      await this.impressoras.listar({ ...recorte, status: filtro.status, livre: filtro.livre }),
      filtro.pagina,
    )
  }

  async buscar(id: string): Promise<Impressora> {
    const impressora = await this.impressoras.buscar(id)
    if (!impressora) throw new ErroAplicacao('nao-encontrado', 'Impressora não encontrada')
    return impressora
  }

  async cadastrar(ator: Usuario, dados: DadosImpressora): Promise<Impressora> {
    exigirPermissao(ator, 'impressoras')
    const impressora = { ...dados, id: this.novoId() }
    await this.impressoras.inserir([impressora], {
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
    if (mudouStatus && dados.status !== 'locada' && (await this.contratos.impressoraEstaInstalada(id)))
      throw new ErroAplicacao(
        'conflito',
        'Esta impressora está em um contrato. Faça a retirada por lá.',
        'status',
      )
    const depois = { ...dados, id }
    await this.impressoras.alterar(depois, {
      usuarioId: ator.id,
      acao: 'alterar',
      entidade: 'impressora',
      entidadeId: id,
      dados: { antes, depois },
    })
    return depois
  }

  async importar(ator: Usuario, linhas: DadosImpressora[]): Promise<ResultadoImportacao> {
    exigirPermissao(ator, 'importacao')
    const cadastradas = await this.impressoras.numerosDeSerie()
    const { novos, repetidos } = separarRepetidos(linhas, cadastradas, (l) => l.numeroSerie)
    const impressoras = novos.map((dados) => ({ ...dados, id: this.novoId() }))
    if (impressoras.length)
      await this.impressoras.inserir(impressoras, {
        usuarioId: ator.id,
        acao: 'importar',
        entidade: 'impressora',
        entidadeId: null,
        dados: { ids: impressoras.map((i) => i.id) },
      })
    return { inseridos: impressoras.length, repetidos: repetidos.map((r) => r.numeroSerie) }
  }
}
