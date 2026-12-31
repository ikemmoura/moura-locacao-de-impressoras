import { normalizar } from './texto'

export type DadosModelo = {
  marca: string
  modelo: string
  /** Quantas a empresa tem hoje, inclusive as que estão nos clientes. */
  quantidade: number
  observacoes: string | null
}
export type ModeloCadastrado = DadosModelo & { id: string }
/** `locadas`: as que estão em um contrato agora. */
export type Modelo = ModeloCadastrado & { locadas: number }
export type TotaisDeImpressoras = { disponiveis: number; locadas: number }

export const nomeDoModelo = ({ marca, modelo }: Pick<DadosModelo, 'marca' | 'modelo'>) => `${marca} ${modelo}`

/** "HP M402" e "hp m402" são o mesmo modelo. */
export const chaveDoModelo = (m: Pick<DadosModelo, 'marca' | 'modelo'>) => normalizar(nomeDoModelo(m))

export const disponiveis = ({ quantidade, locadas }: Modelo) => quantidade - locadas

/** Planilha com uma linha por máquina: soma as linhas do mesmo modelo. */
export function juntarModelos(linhas: DadosModelo[]): DadosModelo[] {
  return [...Map.groupBy(linhas, chaveDoModelo).values()].map((iguais) => ({
    ...iguais[0]!,
    quantidade: iguais.reduce((total, m) => total + m.quantidade, 0),
  }))
}
