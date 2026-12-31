import type {
  AlteracaoInstalacao,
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
  type Contrato,
  type ContratoDetalhado,
  type DadosContrato,
  type Instalacao,
  type ResumoContrato,
  type TermosContrato,
} from '../../shared/dominio/contrato'
import { formatarCompetencia, formatarData } from '../../shared/dominio/data'
import { contadorDePartida, descreverContador } from '../../shared/dominio/leitura'
import { NOME_STATUS, type Impressora } from '../../shared/dominio/impressora'
import { nomeDoModelo } from '../../shared/dominio/modelo'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirMaquinaSemSerie } from './modelos'
import { exigirPermissao } from './permissao'
import type {
  GeradorDeId,
  RegistroAuditoria,
  RepositorioClientes,
  RepositorioContratos,
  RepositorioImpressoras,
  RepositorioLeituras,
  RepositorioModelos,
} from './portas'

const invalido = (mensagem: string, campo?: string) => new ErroAplicacao('invalido', mensagem, campo)

export class CasosDeUsoContratos {
  constructor(
    private readonly contratos: RepositorioContratos,
    private readonly clientes: Pick<RepositorioClientes, 'buscar'>,
    private readonly impressoras: Pick<RepositorioImpressoras, 'buscarPorSerie'>,
    private readonly modelos: Pick<RepositorioModelos, 'buscar'>,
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

  async instalar(
    ator: Usuario,
    id: string,
    { modeloId, numeroSerie, ...dados }: DadosInstalacao,
  ): Promise<ContratoDetalhado> {
    const contrato = await this.buscarAtivo(ator, id)
    if (dados.instaladaEm < contrato.inicio)
      throw invalido(`O contrato começa em ${formatarData(contrato.inicio)}`, 'instaladaEm')
    await this.conferirLocal(contrato, dados.enderecoId)
    const { impressoraId, nova } = await this.escolherMaquina(modeloId, numeroSerie)

    const instalacao: Instalacao = {
      ...dados,
      id: this.novoId(),
      contratoId: id,
      impressoraId,
      retiradaEm: null,
      contadorFinal: null,
    }
    const registro = auditoria(ator, 'instalar', id, { ...instalacao, numeroSerie })
    await this.contratos.gravarInstalacao(instalacao, 'locada', registro, nova)
    return this.buscar(ator, id)
  }

  /** Muda o lugar ou o valor de uma impressora instalada. O que já foi cobrado não muda. */
  async alterarInstalacao(
    ator: Usuario,
    id: string,
    instalacaoId: string,
    { contadorAtual, ...condicoes }: AlteracaoInstalacao,
  ) {
    const contrato = await this.buscarAtivo(ator, id)
    const antes = instalada(contrato, instalacaoId)
    if (condicoes.enderecoId !== antes.enderecoId) await this.conferirLocal(contrato, condicoes.enderecoId)
    const depois = { ...antes, ...condicoes }
    if (!antes.paginas && condicoes.paginas)
      depois.contadorInicial = await this.contadorParaComecar(antes, contadorAtual)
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
    const usoNovo = antes.paginas !== null && ultimaLeitura !== contadorFinal
    const cobradas = await this.contratos.competenciasCobradas(instalacaoId)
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
      .map((i) => ({
        ...i,
        valorMensalCentavos: reajustar(i.valorMensalCentavos, percentual),
        paginas: i.paginas && reajustarPaginas(i.paginas, percentual),
      }))
    const depois = {
      ...semDetalhes(antes),
      ultimoReajuste: data,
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

  /** Uma máquina que voltou é reconhecida pelo número de série; um número novo a tira da quantidade. */
  private async escolherMaquina(
    modeloId: string,
    numeroSerie: string,
  ): Promise<{ impressoraId: string; nova?: Impressora }> {
    const conhecida = await this.impressoras.buscarPorSerie(numeroSerie)
    if (conhecida) {
      await this.conferirLivre(conhecida, modeloId)
      return { impressoraId: conhecida.id }
    }
    const { marca, modelo, colorida } = await exigirMaquinaSemSerie(this.modelos, modeloId)
    const id = this.novoId()
    const nova: Impressora = {
      id,
      modeloId,
      marca,
      modelo,
      colorida,
      numeroSerie,
      patrimonio: null,
      status: 'locada',
      dataCompra: null,
      valorCompraCentavos: null,
      observacoes: null,
    }
    return { impressoraId: id, nova }
  }

  private async conferirLivre(impressora: Impressora, modeloId: string) {
    const recusar = (motivo: string) => {
      throw new ErroAplicacao('conflito', motivo, 'numeroSerie')
    }
    if (impressora.modeloId !== modeloId) recusar(`Este número de série é de uma ${nomeDoModelo(impressora)}`)
    if (await this.contratos.impressoraEstaInstalada(impressora.id))
      recusar('A impressora com este número de série já está em um contrato')
    if (impressora.status === 'manutencao' || impressora.status === 'baixada')
      recusar(`Esta impressora não pode ser instalada. Status: ${NOME_STATUS[impressora.status]}`)
  }

  /** De valor fixo para páginas: o que foi impresso até aqui não pode ser cobrado. */
  private async contadorParaComecar(instalacao: Instalacao, atual: number | null | undefined) {
    if (atual == null) throw invalido('Informe o contador atual', 'contadorAtual')
    conferirContador(atual, await this.ultimoContador(instalacao), 'contadorAtual')
    return atual
  }

  private async ultimoContador(instalacao: Instalacao) {
    return contadorDePartida(await this.ultimaLeitura(instalacao), instalacao)
  }

  private async ultimaLeitura({ id }: Instalacao) {
    const lidas = (await this.leituras.daInstalacao(id))?.leituras ?? []
    return lidas.toSorted((a, b) => a.competencia.localeCompare(b.competencia)).at(-1)
  }

  /** Devolve o último contador conhecido. */
  private async conferirContadorFinal(instalacao: Instalacao, retiradaEm: string, final: number) {
    const ultima = await this.ultimaLeitura(instalacao)
    if (ultima && ultima.competencia > ultimaCompetenciaEmUso(retiradaEm))
      throw invalido(
        `Já existe leitura de ${formatarCompetencia(ultima.competencia)}, depois da retirada`,
        'retiradaEm',
      )
    const conhecido = contadorDePartida(ultima, instalacao)
    conferirContador(final, conhecido, 'contadorFinal')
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

function conferirContador(contador: number, ultimo: number, campo: string) {
  if (contador < ultimo)
    throw invalido(`O contador não pode ser menor que o último: ${descreverContador(ultimo)}`, campo)
}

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
