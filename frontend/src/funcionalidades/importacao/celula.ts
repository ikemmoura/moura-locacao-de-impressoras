import type { StatusImpressora } from '../../../../shared/dominio/impressora'
import { cnpjValido, cpfValido, limparDocumento } from '../../../../shared/dominio/documento'
import { lerCentavos } from '../../../../shared/dominio/dinheiro'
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

/** Aceita data do Excel, "05/03/2024" ou "2024-03-05". */
export function lerData(v: Celula): string {
  const texto = textoDaCelula(v)
  const brasileira = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto)
  if (!brasileira) return texto
  const [, dia, mes, ano] = brasileira
  return `${ano}-${mes!.padStart(2, '0')}-${dia!.padStart(2, '0')}`
}

/** NaN faz a validação do contrato apontar o erro. */
export function lerContador(v: Celula): number {
  if (typeof v === 'number') return v
  return celulaVazia(v) ? 0 : (lerInteiro(textoDaCelula(v)) ?? NaN)
}

export function lerValorEmCentavos(v: Celula): number | null {
  if (typeof v === 'number') return Math.round(v * 100)
  return celulaVazia(v) ? null : (lerCentavos(textoDaCelula(v)) ?? NaN)
}

const PALAVRAS_PB = ['', 'nao', 'n', '0', 'false', 'mono', 'monocromatica', 'pb', 'p&b', 'preto e branco']
const PALAVRAS_COR = ['sim', 's', '1', 'x', 'true', 'color', 'colorida', 'colorido']

export function lerColorida(v: Celula): boolean | undefined {
  const texto = normalizar(textoDaCelula(v))
  if (PALAVRAS_PB.includes(texto)) return false
  if (PALAVRAS_COR.includes(texto)) return true
  return undefined
}

const PALAVRAS_POR_STATUS: Record<StatusImpressora, string[]> = {
  disponivel: ['', 'disponivel', 'estoque', 'em estoque', 'livre'],
  locada: ['locada', 'locado', 'alugada', 'alugado'],
  manutencao: ['manutencao', 'em manutencao'],
  baixada: ['baixada', 'baixado', 'sucata', 'vendida'],
}

export function lerStatus(v: Celula): StatusImpressora | undefined {
  const texto = normalizar(textoDaCelula(v))
  const achado = Object.entries(PALAVRAS_POR_STATUS).find(([, palavras]) => palavras.includes(texto))
  return achado?.[0] as StatusImpressora | undefined
}
