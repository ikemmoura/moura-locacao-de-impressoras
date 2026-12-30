import {
  emUsoNaCompetencia,
  ultimaCompetenciaEmUso,
  type Contadores,
  type Contrato,
  type InstalacaoDetalhada,
} from './contrato'
import {
  competenciaDe,
  diaNaCompetencia,
  diasDoMes,
  diasEntre,
  formatarCompetencia,
  primeiroDia,
  somarMeses,
} from './data'
import { valorDasPaginas } from './dinheiro'

export const FORMAS_PAGAMENTO = ['pix', 'boleto', 'transferencia', 'dinheiro', 'cartao'] as const
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]
export const NOME_FORMA: Record<FormaPagamento, string> = {
  pix: 'Pix',
  boleto: 'Boleto',
  transferencia: 'Transferência',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
}

export type StatusCobranca = 'aberta' | 'paga' | 'cancelada'
export const SITUACOES_COBRANCA = ['aberta', 'atrasada', 'paga', 'cancelada'] as const
export type SituacaoCobranca = (typeof SITUACOES_COBRANCA)[number]
export const NOME_SITUACAO: Record<SituacaoCobranca, string> = {
  aberta: 'A receber',
  atrasada: 'Atrasada',
  paga: 'Paga',
  cancelada: 'Cancelada',
}

export type ItemCobranca = { descricao: string; valorCentavos: number }
export type Pagamento = { data: string; valorCentavos: number; forma: FormaPagamento }
/** Guarda os valores calculados: mudanças futuras no contrato não alteram o que já foi cobrado. */
export type Cobranca = {
  id: string
  contratoId: string
  competencia: string
  vencimento: string
  totalCentavos: number
  status: StatusCobranca
  pagamento: Pagamento | null
  motivoCancelamento: string | null
  itens: ItemCobranca[]
}
export type ResumoCobranca = Omit<Cobranca, 'itens'> & { contratoNumero: number; clienteNome: string }
export type CobrancaDetalhada = ResumoCobranca & { itens: ItemCobranca[] }
export type TotaisCobranca = Record<'aReceberCentavos' | 'atrasadoCentavos' | 'recebidoCentavos', number>

export function situacaoDe(
  cobranca: Pick<Cobranca, 'status' | 'vencimento'>,
  hoje: string,
): SituacaoCobranca {
  return cobranca.status === 'aberta' && cobranca.vencimento < hoje ? 'atrasada' : cobranca.status
}

/** O mês é cobrado depois de encerrado: vence no mês seguinte. */
export const vencimentoDe = (competencia: string, dia: number) =>
  diaNaCompetencia(somarMeses(competencia, 1), dia)

export type InstalacaoACobrar = InstalacaoDetalhada & {
  leituraAnterior: Contadores
  leituraAtual: Contadores | null
}
export type ContratoACobrar = Contrato & {
  clienteNome: string
  instalacoes: InstalacaoACobrar[]
  competenciasCobradas: string[]
}
export type ResultadoCalculo = { itens: ItemCobranca[] } | { pendencia: string }

/** Calcula os itens do mês ou diz o que falta para poder cobrar. */
export function calcularCobranca(contrato: ContratoACobrar, competencia: string): ResultadoCalculo {
  const emUso = contrato.instalacoes.filter((i) => emUsoNaCompetencia(i, competencia))
  if (!emUso.length) return { pendencia: 'Nenhuma impressora instalada neste mês' }
  const resultado = contrato.paginas
    ? cobrarPaginas(contrato, emUso, competencia)
    : { itens: emUso.map((i) => cobrarFixo(i, competencia)) }
  if ('itens' in resultado && !somar(resultado.itens)) return { pendencia: 'O valor calculado é zero' }
  return resultado
}

export const somar = (itens: ItemCobranca[]) => itens.reduce((total, i) => total + i.valorCentavos, 0)

function cobrarFixo(i: InstalacaoACobrar, competencia: string): ItemCobranca {
  const { dias, total } = diasEmUso(i.instaladaEm, i.retiradaEm, competencia)
  return {
    descricao: `${i.impressora}, série ${i.numeroSerie}${sufixoProporcional(dias, total)}`,
    valorCentavos: Math.round((i.valorMensalCentavos * dias) / total),
  }
}

function cobrarPaginas(
  contrato: ContratoACobrar,
  emUso: InstalacaoACobrar[],
  competencia: string,
): ResultadoCalculo {
  const anterior = somarMeses(competencia, -1)
  // Sem isto, as páginas de dois meses consumiriam a franquia de um só.
  const deviaTerCobrado =
    anterior >= contrato.primeiraCompetencia &&
    contrato.instalacoes.some((i) => emUsoNaCompetencia(i, anterior))
  if (deviaTerCobrado && !contrato.competenciasCobradas.includes(anterior))
    return { pendencia: `Gere antes a cobrança de ${formatarCompetencia(anterior)}` }

  const usos = emUso.map((i) => ({ serie: i.numeroSerie, uso: usoNoMes(i, competencia) }))
  const semLeitura = usos.filter((u) => !u.uso).map((u) => u.serie)
  if (semLeitura.length) return { pendencia: `Falta a leitura de: ${semLeitura.join(', ')}` }

  const { valorMinimoCentavos, franquiaPb, franquiaCor, precoPb, precoCor } = contrato.paginas!
  const { dias, total } = diasEmUso(contrato.inicio, contrato.encerradoEm, competencia)
  const proporcional = (valor: number) => Math.round((valor * dias) / total)
  const paginas = (cor: keyof Contadores) => usos.reduce((soma, u) => soma + u.uso![cor], 0)
  const minimo: ItemCobranca = {
    descricao: `Franquia mínima${sufixoProporcional(dias, total)}`,
    valorCentavos: proporcional(valorMinimoCentavos),
  }
  return {
    itens: [
      minimo,
      ...cobrarExcedente('P&B', paginas('pb'), proporcional(franquiaPb), precoPb),
      ...cobrarExcedente('coloridas', paginas('cor'), proporcional(franquiaCor), precoCor),
    ],
  }
}

function cobrarExcedente(tipo: string, impressas: number, franquia: number, preco: number): ItemCobranca[] {
  const excedente = impressas - franquia
  if (excedente <= 0) return []
  const n = (valor: number) => valor.toLocaleString('pt-BR')
  return [
    {
      descricao: `${n(excedente)} páginas ${tipo} excedentes (${n(impressas)} impressas, ${n(franquia)} na franquia)`,
      valorCentavos: valorDasPaginas(excedente, preco),
    },
  ]
}

/** Na retirada vale o contador final; nos demais meses, a leitura. */
function usoNoMes(i: InstalacaoACobrar, competencia: string): Contadores | null {
  const saiuNesteMes = i.retiradaEm && ultimaCompetenciaEmUso(i.retiradaEm) === competencia
  const fim = saiuNesteMes ? i.contadorFinal : i.leituraAtual
  return fim && { pb: fim.pb - i.leituraAnterior.pb, cor: fim.cor - i.leituraAnterior.cor }
}

/** Dias do mês entre `inicio` (contado) e `fim` (não contado). */
function diasEmUso(inicio: string, fim: string | null, competencia: string) {
  const total = diasDoMes(competencia)
  const inicioDoMes = primeiroDia(competencia)
  const fimDoMes = primeiroDia(somarMeses(competencia, 1))
  const de = competenciaDe(inicio) === competencia ? inicio : inicioDoMes
  const ate = fim && fim < fimDoMes ? fim : fimDoMes
  return { dias: Math.max(0, diasEntre(de, ate)), total }
}

const sufixoProporcional = (dias: number, total: number) =>
  dias < total ? ` (${dias} de ${total} dias)` : ''
