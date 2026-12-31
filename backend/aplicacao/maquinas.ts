import type { Impressora } from '../../shared/dominio/impressora'
import { nomeDoModelo } from '../../shared/dominio/modelo'
import { ErroAplicacao } from './erros'
import { exigirDisponivel } from './modelos'
import type { GeradorDeId, RepositorioContratos, RepositorioImpressoras, RepositorioModelos } from './portas'

export type MaquinaPedida = { modeloId: string; numeroSerie: string }
/** `nova`: máquina que ganhou número de série agora. */
export type MaquinaEscolhida = { impressoraId: string; nova?: Impressora }
/** Nome do campo a destacar quando a máquina da posição `indice` é recusada. */
type NomeDoCampo = (campo: string, indice: number) => string

/** Acha, pelo número de série, as máquinas que vão para um contrato. */
export class EscolhaDeMaquinas {
  constructor(
    private readonly contratos: Pick<RepositorioContratos, 'impressorasInstaladas'>,
    private readonly impressoras: Pick<RepositorioImpressoras, 'buscarPorSeries'>,
    private readonly modelos: Pick<RepositorioModelos, 'buscarVarios'>,
    private readonly novoId: GeradorDeId,
  ) {}

  /** Uma máquina que voltou é reconhecida pelo número, com o histórico; um número novo a cadastra. */
  async escolher(
    pedidas: MaquinaPedida[],
    nomeDoCampo: NomeDoCampo = (campo) => campo,
  ): Promise<MaquinaEscolhida[]> {
    const [conhecidas, modelos] = await Promise.all([
      this.impressoras.buscarPorSeries(pedidas.map((p) => p.numeroSerie)),
      this.modelos.buscarVarios(pedidas.map((p) => p.modeloId)),
    ])
    const instaladas = new Set(await this.contratos.impressorasInstaladas(conhecidas.map((i) => i.id)))
    const usadas = new Set<string>()
    const reservadasDoModelo = new Map<string, number>()

    const escolherUma = ({ modeloId, numeroSerie }: MaquinaPedida): MaquinaEscolhida => {
      if (usadas.has(numeroSerie)) recusarSerie('Este número de série está repetido no contrato')
      usadas.add(numeroSerie)
      const conhecida = conhecidas.find((i) => i.numeroSerie === numeroSerie)
      if (conhecida) conferirLivre(conhecida, modeloId, instaladas)
      const reservadas = reservadasDoModelo.get(modeloId) ?? 0
      const modelo = exigirDisponivel(
        modelos.find((m) => m.id === modeloId),
        reservadas,
      )
      reservadasDoModelo.set(modeloId, reservadas + 1)
      if (conhecida) return { impressoraId: conhecida.id }
      const { marca, modelo: nome } = modelo
      const nova = { id: this.novoId(), modeloId, marca, modelo: nome, numeroSerie }
      return { impressoraId: nova.id, nova }
    }
    return pedidas.map((pedida, indice) => {
      try {
        return escolherUma(pedida)
      } catch (erro) {
        if (!(erro instanceof ErroAplicacao) || !erro.campo) throw erro
        throw new ErroAplicacao(erro.tipo, erro.message, nomeDoCampo(erro.campo, indice))
      }
    })
  }
}

function recusarSerie(motivo: string): never {
  throw new ErroAplicacao('conflito', motivo, 'numeroSerie')
}

function conferirLivre(impressora: Impressora, modeloId: string, instaladas: Set<string>) {
  if (impressora.modeloId !== modeloId)
    recusarSerie(`Este número de série é de uma ${nomeDoModelo(impressora)}`)
  if (instaladas.has(impressora.id))
    recusarSerie('A impressora com este número de série já está em um contrato')
}
