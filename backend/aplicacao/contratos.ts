import type {
  CondicoesInstalacao,
  DadosInstalacao,
  DadosReajuste,
  DadosRetirada,
} from '../../shared/contratos/contrato'
import type { Pagina } from '../../shared/contratos/respostas'
import {
  cobrancasAfetadasPeloFim,
  proximoReajuste,
  reajustar,
  reajustarPaginas,
  ultimaCompetenciaEmUso,
  type Contadores,
  type Contrato,
  type ContratoDetalhado,
  type DadosContrato,
  type Instalacao,
  type ResumoContrato,
  type TermosContrato,
} from '../../shared/dominio/contrato'
import { competenciaDe, formatarCompetencia, formatarData } from '../../shared/dominio/data'
import { descreverContador, menorQue, mesmosContadores } from '../../shared/dominio/leitura'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type {
  GeradorDeId,
  RegistroAuditoria,
  RepositorioClientes,
  RepositorioContratos,
  RepositorioImpressoras,
  RepositorioLeituras,
} from './portas'

const invalido = (mensagem: string, campo?: string) => new ErroAplicacao('invalido', mensagem, campo)

export class CasosDeUsoContratos {
  constructor(
    private readonly contratos: RepositorioContratos,
    private readonly clientes: Pick<RepositorioClientes, 'buscar'>,
    private readonly impressoras: Pick<RepositorioImpressoras, 'buscar'>,
    private readonly leituras: Pick<RepositorioLeituras, 'daInstalacao'>,
    private readonly novoId: GeradorDeId,
  ) {}

  async listar(
    ator: Usuario,
    filtro: { busca?: string; ativo?: boolean; pagina: number },
  ): Promise<Pagina<ResumoContrato>> {
    exigirPermissao(ator, 'contratos')
    const recorte = recorteDaPagina(filtro.pagina, filtro.busca)
    return montarPagina(await this.contratos.listar({ ...recorte, ativo: filtro.ativo }), filtro.pagina)
  }

  async buscar(ator: Usuario, id: string): Promise<ContratoDetalhado> {
    exigirPermissao(ator, 'contratos')
    const contrato = await this.contratos.buscar(id)
    if (!contrato) throw new ErroAplicacao('nao-encontrado', 'Contrato não encontrado')
    return contrato
  }

  async criar(ator: Usuario, dados: DadosContrato): Promise<ContratoDetalhado> {
    exigirPermissao(ator, 'contratos')
    const cliente = await this.clientes.buscar(dados.clienteId)
    if (!cliente?.ativo) throw invalido('Escolha um cliente ativo', 'clienteId')
    const contrato = { ...dados, id: this.novoId(), ultimoReajuste: null, encerradoEm: null }
    await this.contratos.inserir(contrato, auditoria(ator, 'criar', contrato.id, contrato))
    return this.buscar(ator, contrato.id)
  }

  async alterar(ator: Usuario, id: string, termos: TermosContrato): Promise<ContratoDetalhado> {
    const antes = await this.buscarAtivo(ator, id)
    if ((termos.paginas === null) !== (antes.paginas === null))
      throw invalido('A modalidade de um contrato não pode mudar. Encerre este e crie outro.', 'paginas')
    if (termos.vigenciaAte && termos.vigenciaAte <= antes.inicio)
      throw invalido('O fim da vigência deve ser depois do início', 'vigenciaAte')
    const depois = { ...semDetalhes(antes), ...termos }
    await this.contratos.alterar(
      depois,
      [],
      auditoria(ator, 'alterar', id, { antes: semDetalhes(antes), depois }),
    )
    return this.buscar(ator, id)
  }

  async instalar(ator: Usuario, id: string, dados: DadosInstalacao): Promise<ContratoDetalhado> {
    const contrato = await this.buscarAtivo(ator, id)
    if (dados.instaladaEm < contrato.inicio)
      throw invalido(`O contrato começa em ${formatarData(contrato.inicio)}`, 'instaladaEm')
    await this.conferirLocal(contrato, dados.enderecoId)
    await this.conferirImpressoraLivre(dados.impressoraId)
    const mes = competenciaDe(dados.instaladaEm)
    impedirSeCobrado((await this.contratos.competenciasCobradas(id)).filter((c) => c >= mes))

    const instalacao: Instalacao = {
      ...dados,
      id: this.novoId(),
      contratoId: id,
      valorMensalCentavos: valorMensal(contrato, dados),
      retiradaEm: null,
      contadorFinal: null,
    }
    await this.contratos.gravarInstalacao(instalacao, 'locada', auditoria(ator, 'instalar', id, instalacao))
    return this.buscar(ator, id)
  }

  /** Muda o lugar ou o valor de uma impressora instalada. O que já foi cobrado não muda. */
  async alterarInstalacao(ator: Usuario, id: string, instalacaoId: string, condicoes: CondicoesInstalacao) {
    const contrato = await this.buscarAtivo(ator, id)
    const antes = instalada(contrato, instalacaoId)
    if (condicoes.enderecoId !== antes.enderecoId) await this.conferirLocal(contrato, condicoes.enderecoId)
    const depois = { ...antes, ...condicoes, valorMensalCentavos: valorMensal(contrato, condicoes) }
    await this.contratos.gravarInstalacao(depois, 'locada', auditoria(ator, 'alterar', id, { antes, depois }))
    return this.buscar(ator, id)
  }

  async retirar(
    ator: Usuario,
    id: string,
    instalacaoId: string,
    dados: DadosRetirada,
  ): Promise<ContratoDetalhado> {
    const contrato = await this.buscarAtivo(ator, id)
    const antes = instalada(contrato, instalacaoId)
    const { retiradaEm, contadorFinal, destino } = dados
    if (retiradaEm <= antes.instaladaEm)
      throw invalido(`A impressora foi instalada em ${formatarData(antes.instaladaEm)}`, 'retiradaEm')

    const ultimaLeitura = await this.conferirContadorFinal(antes, retiradaEm, contadorFinal)
    const usoNovo = contrato.modalidade === 'paginas' && !mesmosContadores(ultimaLeitura, contadorFinal)
    const cobradas = await this.contratos.competenciasCobradas(id)
    impedirSeCobrado(cobrancasAfetadasPeloFim(cobradas, retiradaEm, usoNovo))

    const depois = { ...antes, retiradaEm, contadorFinal }
    await this.contratos.gravarInstalacao(depois, destino, auditoria(ator, 'retirar', id, depois))
    return this.buscar(ator, id)
  }

  async reajustar(
    ator: Usuario,
    id: string,
    { data, percentual }: DadosReajuste,
  ): Promise<ContratoDetalhado> {
    const antes = await this.buscarAtivo(ator, id)
    const permitidoEm = proximoReajuste(antes)
    if (data < permitidoEm)
      throw invalido(`O próximo reajuste é a partir de ${formatarData(permitidoEm)}`, 'data')
    const instalacoes = antes.instalacoes
      .filter((i) => !i.retiradaEm)
      .map((i) => ({ ...i, valorMensalCentavos: reajustar(i.valorMensalCentavos, percentual) }))
    const depois = {
      ...semDetalhes(antes),
      ultimoReajuste: data,
      paginas: antes.paginas && reajustarPaginas(antes.paginas, percentual),
    }
    await this.contratos.alterar(
      depois,
      instalacoes,
      auditoria(ator, 'reajustar', id, { percentual, antes, depois: { ...depois, instalacoes } }),
    )
    return this.buscar(ator, id)
  }

  async encerrar(ator: Usuario, id: string, encerradoEm: string): Promise<ContratoDetalhado> {
    const contrato = await this.buscarAtivo(ator, id)
    if (contrato.instalacoes.some((i) => !i.retiradaEm))
      throw new ErroAplicacao('conflito', 'Retire todas as impressoras antes de encerrar o contrato')
    const ultimaRetirada = contrato.instalacoes
      .map((i) => i.retiradaEm!)
      .toSorted()
      .at(-1)
    if (encerradoEm <= contrato.inicio || (ultimaRetirada && encerradoEm < ultimaRetirada))
      throw invalido('O encerramento deve ser depois do início e da última retirada', 'encerradoEm')
    impedirSeCobrado(cobrancasAfetadasPeloFim(await this.contratos.competenciasCobradas(id), encerradoEm))
    const depois = { ...semDetalhes(contrato), encerradoEm }
    await this.contratos.alterar(depois, [], auditoria(ator, 'encerrar', id, { encerradoEm }))
    return this.buscar(ator, id)
  }

  private async buscarAtivo(ator: Usuario, id: string): Promise<ContratoDetalhado> {
    const contrato = await this.buscar(ator, id)
    if (contrato.encerradoEm) throw new ErroAplicacao('conflito', 'Este contrato já foi encerrado')
    return contrato
  }

  private async conferirLocal(contrato: Contrato, enderecoId: string | null) {
    if (!enderecoId) return
    const cliente = await this.clientes.buscar(contrato.clienteId)
    if (!cliente?.enderecos.some((e) => e.id === enderecoId))
      throw invalido('Este local não é do cliente do contrato', 'enderecoId')
  }

  private async conferirImpressoraLivre(impressoraId: string) {
    const impressora = await this.impressoras.buscar(impressoraId)
    const livre = impressora?.status === 'disponivel' || impressora?.status === 'locada'
    if (!livre || (await this.contratos.impressoraEstaInstalada(impressoraId)))
      throw new ErroAplicacao('conflito', 'Esta impressora não está disponível para instalar', 'impressoraId')
  }

  /** Devolve o último contador conhecido. */
  private async conferirContadorFinal(instalacao: Instalacao, retiradaEm: string, final: Contadores) {
    const lidas = (await this.leituras.daInstalacao(instalacao.id))?.leituras ?? []
    const ultima = lidas.toSorted((a, b) => a.competencia.localeCompare(b.competencia)).at(-1)
    if (ultima && ultima.competencia > ultimaCompetenciaEmUso(retiradaEm))
      throw invalido(
        `Já existe leitura de ${formatarCompetencia(ultima.competencia)}, depois da retirada`,
        'retiradaEm',
      )
    const conhecido = ultima?.contador ?? instalacao.contadorInicial
    if (menorQue(final, conhecido))
      throw invalido(
        `O contador final não pode ser menor que o último: ${descreverContador(conhecido)}`,
        'contadorFinal',
      )
    return conhecido
  }
}

function semDetalhes({
  clienteNome: _nome,
  instalacoes: _instalacoes,
  ...contrato
}: ContratoDetalhado): Contrato {
  return contrato
}

/** Em contrato por páginas, a impressora não tem valor próprio. */
const valorMensal = (contrato: Contrato, { valorMensalCentavos }: CondicoesInstalacao) =>
  contrato.modalidade === 'fixo' ? valorMensalCentavos : 0

function instalada(contrato: ContratoDetalhado, instalacaoId: string): Instalacao {
  const achada = contrato.instalacoes.find((i) => i.id === instalacaoId && !i.retiradaEm)
  if (!achada) throw new ErroAplicacao('nao-encontrado', 'Esta impressora não está instalada no contrato')
  const { impressora: _i, numeroSerie: _n, local: _l, ...instalacao } = achada
  return instalacao
}

function impedirSeCobrado(competencias: string[]) {
  if (!competencias.length) return
  const meses = competencias.toSorted().map(formatarCompetencia).join(', ')
  throw new ErroAplicacao('conflito', `Isto muda valores já cobrados. Cancele antes a cobrança de: ${meses}`)
}

function auditoria(
  ator: Usuario,
  acao: RegistroAuditoria['acao'],
  entidadeId: string,
  dados: unknown,
): RegistroAuditoria {
  return { usuarioId: ator.id, acao, entidade: 'contrato', entidadeId, dados }
}
