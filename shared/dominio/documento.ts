/** Documento só com letras e números (o CNPJ pode ter letras desde julho de 2026). */
export function limparDocumento(texto: string): string {
  return texto.toUpperCase().replace(/[^0-9A-Z]/g, '')
}

/** 11 números são um CPF; mais que isso, um CNPJ. Incompleto não muda o que já se sabia. */
export function tipoPeloDocumento(texto: string, atual: 'PF' | 'PJ'): 'PF' | 'PJ' {
  const documento = limparDocumento(texto)
  if (documento.length > 11) return 'PJ'
  return /^\d{11}$/.test(documento) ? 'PF' : atual
}

export function cpfValido(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false
  const digito = (n: number) => {
    let soma = 0
    for (let i = 0; i < n; i++) soma += Number(cpf[i]) * (n + 1 - i)
    const resto = (soma * 10) % 11
    return resto === 10 ? 0 : resto
  }
  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10])
}

export function cnpjValido(cnpj: string): boolean {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1+$/.test(cnpj)) return false
  const digito = (n: number) => {
    let soma = 0
    // Pesos de 2 a 9, da direita para a esquerda. Cada caractere vale o código ASCII menos 48.
    for (let i = 0; i < n; i++) soma += (cnpj.charCodeAt(i) - 48) * (((n - 1 - i) % 8) + 2)
    const resto = soma % 11
    return resto < 2 ? 0 : 11 - resto
  }
  return digito(12) === Number(cnpj[12]) && digito(13) === Number(cnpj[13])
}

export function formatarDocumento(doc: string | null | undefined): string {
  if (!doc) return ''
  if (doc.length === 11) return doc.replace(/^(.{3})(.{3})(.{3})(.{2})$/, '$1.$2.$3-$4')
  if (doc.length === 14) return doc.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5')
  return doc
}
