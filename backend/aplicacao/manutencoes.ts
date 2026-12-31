import type { DadosConclusao, DadosPeca } from '../../shared/contratos/manutencao'
import type { Pagina } from '../../shared/contratos/respostas'
import { formatarData } from '../../shared/dominio/data'
import type { Impressora, StatusImpressora } from '../../shared/dominio/impressora'
import {
  statusDepoisDoConserto,
  statusEmConserto,
  type DadosManutencao,
  type Manutencao,
  type ManutencaoDetalhada,
  type ResumoManutencao,
  type StatusManutencao,
} from '../../shared/dominio/manutencao'
import type { Usuario } from '../../shared/dominio/usuario'
import { impedirDataFutura } from './datas'
import { ErroAplicacao } from './erros'
import type { CasosDeUsoEstoque } from './estoque'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type {
  GeradorDeId,
  RegistroAuditoria,
  Relogio,
  RepositorioImpressoras,
  RepositorioManutencoes,
} from './portas'

export class CasosDeUsoManutencoes {
  constructor(
    private readonly manutencoes: RepositorioManutencoes,
    private readonly impressoras: Pick<RepositorioImpressoras, 'buscar'>,
    private readonly estoque: Pick<CasosDeUsoEstoque, 'retirar' | 'devolver'>,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(
    ator: Usuario,
    filtro: { busca?: string; status?: StatusManutencao; pagina: number },
  ): Promise<Pagina<ResumoManutencao>> {
    exigirPermissao(ator, 'manutencoes')
    const recorte = recorteDaPagina(filtro.pagina, filtro.busca)
    return montarPagina(await this.manutencoes.listar({ ...recorte, status: filtro.status }), filtro.pagina)
  }

  async buscar(ator: Usuario, id: string): Promise<ManutencaoDetalhada> {
    exigirPermissao(ator, 'manutencoes')
    const manutencao = await this.manutencoes.detalhar(id)
    if (!manutencao) throw naoEncontrada()
    return manutencao
  }

  async abrir(ator: Usuario, dados: DadosManutencao): Promise<ManutencaoDetalhada> {
    exigirPermissao(ator, 'manutencoes')
    impedirDataFutura(dados.abertaEm, this.hoje(), 'abertaEm')
    const impressora = await this.impressoraDe(dados.impressoraId)
    if (impressora.status === 'baixada')
      throw new ErroAplicacao('conflito', 'Esta impressora foi baixada', 'impressoraId')
    const nova = {
      ...dados,
      id: this.novoId(),
      instalacaoId: (await this.manutencoes.instalacaoAtual(impressora.id)) ?? null,
      status: 'aberta' as const,
      conclusao: null,
      motivoCancelamento: null,
    }
    const registro = auditoria(ator, 'criar', nova.id, nova)
    await this.manutencoes.inserir(nova, statusEmConserto(impressora.status), registro)
    return this.buscar(ator, nova.id)
  }

  async usarPeca(ator: Usuario, id: string, { produtoId, quantidade }: DadosPeca) {
    const { impressoraId } = await this.exigir(ator, id, 'aberta')
    const saida = { quantidade, impressoraId, data: this.hoje(), observacao: null }
    await this.estoque.retirar(ator, produtoId, saida, id)
    return this.buscar(ator, id)
  }

  async devolverPeca(ator: Usuario, id: string, movimentoId: string): Promise<ManutencaoDetalhada> {
    await this.exigir(ator, id, 'aberta')
    await this.estoque.devolver(ator, movimentoId, id)
    return this.buscar(ator, id)
  }

  async concluir(ator: Usuario, id: string, { destino, ...conclusao }: DadosConclusao) {
    const antes = await this.exigir(ator, id, 'aberta')
    impedirDataFutura(conclusao.concluidaEm, this.hoje(), 'concluidaEm')
    if (conclusao.concluidaEm < antes.abertaEm)
      throw new ErroAplicacao(
        'invalido',
        `O chamado foi aberto em ${formatarData(antes.abertaEm)}`,
        'concluidaEm',
      )
    return this.mudar(ator, 'concluir', antes, { status: 'concluida', conclusao }, (status) =>
      statusDepoisDoConserto(status, destino),
    )
  }

  async cancelar(ator: Usuario, id: string, motivoCancelamento: string): Promise<ManutencaoDetalhada> {
    const antes = await this.exigir(ator, id, 'aberta')
    if ((await this.buscar(ator, id)).pecas.length)
      throw new ErroAplicacao('conflito', 'Devolva as peças ao estoque antes de cancelar')
    const mudanca = { status: 'cancelada' as const, conclusao: null, motivoCancelamento }
    return this.mudar(ator, 'cancelar', antes, mudanca, (status) =>
      statusDepoisDoConserto(status, 'disponivel'),
    )
  }

  /** Para corrigir um chamado concluído por engano. */
  async reabrir(ator: Usuario, id: string): Promise<ManutencaoDetalhada> {
    const antes = await this.exigir(ator, id, 'concluida')
    return this.mudar(ator, 'reabrir', antes, { status: 'aberta' }, statusEmConserto)
  }

  private async mudar(
    ator: Usuario,
    acao: RegistroAuditoria['acao'],
    antes: Manutencao,
    mudanca: Partial<Manutencao>,
    novoStatus: (atual: StatusImpressora) => StatusImpressora,
  ): Promise<ManutencaoDetalhada> {
    const depois = { ...antes, ...mudanca }
    const { status } = await this.impressoraDe(antes.impressoraId)
    const registro = auditoria(ator, acao, antes.id, { antes, depois })
    await this.manutencoes.alterar(depois, novoStatus(status), registro)
    return this.buscar(ator, antes.id)
  }

  private async exigir(ator: Usuario, id: string, status: StatusManutencao): Promise<Manutencao> {
    exigirPermissao(ator, 'manutencoes')
    const manutencao = await this.manutencoes.buscar(id)
    if (!manutencao) throw naoEncontrada()
    if (manutencao.status !== status)
      throw new ErroAplicacao(
        'conflito',
        status === 'aberta' ? 'Este chamado já foi encerrado' : 'Só um chamado concluído pode ser reaberto',
      )
    return manutencao
  }

  private async impressoraDe(id: string): Promise<Impressora> {
    const impressora = await this.impressoras.buscar(id)
    if (!impressora) throw new ErroAplicacao('invalido', 'Impressora não encontrada', 'impressoraId')
    return impressora
  }
}

const naoEncontrada = () => new ErroAplicacao('nao-encontrado', 'Chamado não encontrado')

function auditoria(
  ator: Usuario,
  acao: RegistroAuditoria['acao'],
  entidadeId: string,
  dados: unknown,
): RegistroAuditoria {
  return { usuarioId: ator.id, acao, entidade: 'manutencao', entidadeId, dados }
}
