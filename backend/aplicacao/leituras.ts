import type { DadosLeitura } from '../../shared/contratos/cobranca'
import type { Contadores } from '../../shared/dominio/contrato'
import { competenciaDe, formatarCompetencia } from '../../shared/dominio/data'
import {
  aceitaLeitura,
  descreverContador,
  menorQue,
  vizinhas,
  type Leitura,
  type LeituraDoMes,
} from '../../shared/dominio/leitura'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, Relogio, RepositorioContratos, RepositorioLeituras } from './portas'

export class CasosDeUsoLeituras {
  constructor(
    private readonly leituras: RepositorioLeituras,
    private readonly contratos: Pick<RepositorioContratos, 'competenciasCobradas'>,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(ator: Usuario, competencia: string): Promise<LeituraDoMes[]> {
    exigirPermissao(ator, 'leituras')
    return this.leituras.doMes(competencia)
  }

  /** Registra a leitura do mês ou corrige a que já existe. */
  async registrar(ator: Usuario, { instalacaoId, competencia, contador }: DadosLeitura): Promise<Leitura> {
    exigirPermissao(ator, 'leituras')
    const encontrada = await this.leituras.daInstalacao(instalacaoId)
    if (!encontrada) throw new ErroAplicacao('nao-encontrado', 'Instalação não encontrada')
    const { instalacao, leituras } = encontrada

    if (competencia > competenciaDe(this.hoje()))
      throw new ErroAplicacao('invalido', 'Este mês ainda não começou')
    if (!aceitaLeitura(instalacao, competencia))
      throw new ErroAplicacao('conflito', 'Esta impressora não tem leitura a registrar neste mês')
    const cobradas = await this.contratos.competenciasCobradas(instalacao.contratoId)
    const depois = cobradas.toSorted().find((c) => c >= competencia)
    if (depois)
      throw new ErroAplicacao('conflito', `A cobrança de ${formatarCompetencia(depois)} já foi gerada`)
    conferirSequencia(contador, vizinhas(leituras, competencia, instalacao))

    const antes = leituras.find((l) => l.competencia === competencia)
    const leitura = { id: antes?.id ?? this.novoId(), instalacaoId, competencia, data: this.hoje(), contador }
    await this.leituras.gravar(leitura, {
      usuarioId: ator.id,
      acao: antes ? 'alterar' : 'criar',
      entidade: 'leitura',
      entidadeId: leitura.id,
      dados: { antes, depois: leitura },
    })
    return leitura
  }
}

function conferirSequencia(contador: Contadores, { anterior, proxima }: ReturnType<typeof vizinhas>) {
  if (menorQue(contador, anterior))
    throw new ErroAplicacao(
      'invalido',
      `O contador não pode ser menor que o anterior: ${descreverContador(anterior)}`,
      'contador',
    )
  if (proxima && menorQue(proxima, contador))
    throw new ErroAplicacao('invalido', 'O contador é maior que o de um mês seguinte', 'contador')
}
