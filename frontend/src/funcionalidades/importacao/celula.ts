import { cnpjValido, cpfValido, limparDocumento } from '../../../../shared/dominio/documento'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { normalizar } from '../../../../shared/dominio/texto'

export type Celula = string | number | boolean | Date | null | undefined

export function textoDaCelula(v: Celula): string {
  if (v == null) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return String(v).trim()
}

export const celulaVazia = (v: Celula) => textoDaCelula(v) === ''

/** O Excel apaga os zeros à esquerda de CPF e CNPJ guardados como número. */
export function lerDocumento(v: Celula): string {
  const documento = limparDocumento(textoDaCelula(v))
  if (!/^\d{3,13}$/.test(documento)) return documento
  const cpf = documento.padStart(11, '0')
  if (cpfValido(cpf)) return cpf
  const cnpj = documento.padStart(14, '0')
  return cnpjValido(cnpj) ? cnpj : documento
}

/** Sem quantidade, a linha é de uma máquina. NaN faz a validação do contrato apontar o erro. */
export function lerQuantidade(v: Celula): number {
  if (typeof v === 'number') return v
  return celulaVazia(v) ? 1 : (lerInteiro(textoDaCelula(v)) ?? NaN)
}

const PALAVRAS_PB = ['', 'nao', 'n', '0', 'false', 'mono', 'monocromatica', 'pb', 'p&b', 'preto e branco']
const PALAVRAS_COR = ['sim', 's', '1', 'x', 'true', 'color', 'colorida', 'colorido']

export function lerColorida(v: Celula): boolean | undefined {
  const texto = normalizar(textoDaCelula(v))
  if (PALAVRAS_PB.includes(texto)) return false
  if (PALAVRAS_COR.includes(texto)) return true
  return undefined
}
