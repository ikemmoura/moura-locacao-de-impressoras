import type { ContagemPorStatus } from './impressora'
import { normalizar } from './texto'

export type DadosModelo = {
  marca: string
  modelo: string
  colorida: boolean
  /** Quantas a empresa tem hoje, com ou sem número de série informado. Não inclui as baixadas. */
  quantidade: number
  observacoes: string | null
}
export type ModeloCadastrado = DadosModelo & { id: string }
/** `contagem` só conhece as máquinas que já têm número de série. */
export type Modelo = ModeloCadastrado & { contagem: ContagemPorStatus }

export const nomeDoModelo = ({ marca, modelo }: Pick<DadosModelo, 'marca' | 'modelo'>) => `${marca} ${modelo}`

/** "HP M402" e "hp m402" são o mesmo modelo. */
export const chaveDoModelo = (m: Pick<DadosModelo, 'marca' | 'modelo'>) => normalizar(nomeDoModelo(m))

export const comSerie = ({ contagem }: Modelo) => contagem.disponivel + contagem.locada + contagem.manutencao

/** As que ainda estão só na quantidade. */
export const semSerie = (m: Modelo) => m.quantidade - comSerie(m)

export const disponiveis = ({ quantidade, contagem }: Modelo) =>
  quantidade - contagem.locada - contagem.manutencao

/** Planilha com uma linha por máquina: soma as linhas do mesmo modelo. */
export function juntarModelos(linhas: DadosModelo[]): DadosModelo[] {
  return [...Map.groupBy(linhas, chaveDoModelo).values()].map((iguais) => ({
    ...iguais[0]!,
    quantidade: iguais.reduce((total, m) => total + m.quantidade, 0),
  }))
}
