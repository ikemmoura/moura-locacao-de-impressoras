import { formatarData } from '../../shared/dominio/data'
import { descreverPrazo, type ResumoConta } from '../../shared/dominio/despesa'
import { formatarReais } from '../../shared/dominio/dinheiro'
import type { MensagemDeEmail } from './portas'

export function escreverAviso(contas: ResumoConta[], hoje: string): Omit<MensagemDeEmail, 'para'> {
  const atrasadas = contas.filter((c) => c.vencimento < hoje)
  const aVencer = contas.filter((c) => c.vencimento >= hoje)
  const secoes = [
    ...escreverSecao('ATRASADAS', atrasadas, hoje),
    ...escreverSecao('PERTO DO VENCIMENTO', aVencer, hoje),
    'Depois de pagar, registre em Despesas para parar de receber o aviso.',
  ]
  return { assunto: escreverAssunto(atrasadas.length, aVencer.length), texto: secoes.join('\n\n') }
}

const contar = (n: number, um: string, varios: string) => (n ? [`${n} ${n === 1 ? um : varios}`] : [])

function escreverAssunto(atrasadas: number, aVencer: number): string {
  const partes = [
    ...contar(atrasadas, 'conta atrasada', 'contas atrasadas'),
    ...contar(aVencer, 'conta perto do vencimento', 'contas perto do vencimento'),
  ]
  return `Moura: ${partes.join(' e ')}`
}

function escreverSecao(titulo: string, contas: ResumoConta[], hoje: string): string[] {
  if (!contas.length) return []
  return [[titulo, ...contas.map((c) => escreverConta(c, hoje))].join('\n')]
}

function escreverConta(c: ResumoConta, hoje: string): string {
  const valor = `${formatarReais(c.valorCentavos)}${c.prevista ? ' (previsto)' : ''}`
  return `- ${c.descricao}: ${valor}. ${descreverPrazo(c.vencimento, hoje)}, ${formatarData(c.vencimento)}.`
}
