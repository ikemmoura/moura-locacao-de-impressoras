import type { Impressora } from '../../shared/dominio/impressora'
import { nomeDoModelo } from '../../shared/dominio/modelo'
import { ErroAplicacao } from './erros'
import { exigirMaquinaSemSerie } from './modelos'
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

  /** Uma máquina que voltou é reconhecida pelo número; um número novo a tira da quantidade do modelo. */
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
    const novasDoModelo = new Map<string, number>()

    const escolherUma = ({ modeloId, numeroSerie }: MaquinaPedida): MaquinaEscolhida => {
      if (usadas.has(numeroSerie)) recusarSerie('Este número de série está repetido no contrato')
      usadas.add(numeroSerie)
      const conhecida = conhecidas.find((i) => i.numeroSerie === numeroSerie)
      if (conhecida) {
        conferirLivre(conhecida, modeloId, instaladas)
        return { impressoraId: conhecida.id }
      }
      const reservadas = novasDoModelo.get(modeloId) ?? 0
      const modelo = exigirMaquinaSemSerie(
        modelos.find((m) => m.id === modeloId),
        reservadas,
      )
      novasDoModelo.set(modeloId, reservadas + 1)
      const nova = maquinaNova(this.novoId(), numeroSerie, modelo)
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
  if (impressora.status === 'baixada') recusarSerie('Esta impressora foi baixada')
}

function maquinaNova(
  id: string,
  numeroSerie: string,
  modelo: { id: string; marca: string; modelo: string },
): Impressora {
  return {
    id,
    modeloId: modelo.id,
    marca: modelo.marca,
    modelo: modelo.modelo,
    numeroSerie,
    patrimonio: null,
    status: 'locada',
    dataCompra: null,
    valorCompraCentavos: null,
    observacoes: null,
  }
}
