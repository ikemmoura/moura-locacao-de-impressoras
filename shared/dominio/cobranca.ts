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
import type { Pagamento, Situacao, StatusPagamento } from './pagamento'

export const NOME_SITUACAO: Record<Situacao, string> = {
  aberta: 'A receber',
  atrasada: 'Atrasada',
  paga: 'Paga',
  cancelada: 'Cancelada',
}

export type ItemCobranca = { descricao: string; valorCentavos: number; setor?: string | null }
/** Guarda os valores calculados: mudanças futuras no contrato não alteram o que já foi cobrado. */
export type Cobranca = {
  id: string
  contratoId: string
  competencia: string
  vencimento: string
  totalCentavos: number
  status: StatusPagamento
  pagamento: Pagamento | null
  motivoCancelamento: string | null
  itens: ItemCobranca[]
}
export type ResumoCobranca = Omit<Cobranca, 'itens'> & { contratoNumero: number; clienteNome: string }
export type CobrancaDetalhada = ResumoCobranca & { itens: ItemCobranca[] }
export type TotaisCobranca = Record<'aReceberCentavos' | 'atrasadoCentavos' | 'recebidoCentavos', number>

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
  const resultado =
    contrato.modalidade === 'paginas'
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
    setor: i.setor,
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

  const usos = emUso.map((i) => ({ instalacao: i, uso: usoNoMes(i, competencia) }))
  const semLeitura = usos.filter((u) => !u.uso).map((u) => u.instalacao.numeroSerie)
  if (semLeitura.length) return { pendencia: `Falta a leitura de: ${semLeitura.join(', ')}` }

  return { itens: usos.flatMap(({ instalacao, uso }) => cobrarFranquia(instalacao, uso!, competencia)) }
}

/** O mínimo da impressora e o que ela passou da própria franquia. */
function cobrarFranquia(i: InstalacaoACobrar, uso: Contadores, competencia: string): ItemCobranca[] {
  const { franquiaPb, franquiaCor, precoPb, precoCor } = i.paginas!
  const { dias, total } = diasEmUso(i.instaladaEm, i.retiradaEm, competencia)
  const franquia = (paginas: number) => Math.round((paginas * dias) / total)
  const excedentes = [
    ...cobrarExcedente('P&B', uso.pb, franquia(franquiaPb), precoPb),
    ...cobrarExcedente('coloridas', uso.cor, franquia(franquiaCor), precoCor),
  ]
  return [
    cobrarFixo(i, competencia),
    ...excedentes.map((e) => ({ ...e, descricao: `Série ${i.numeroSerie}: ${e.descricao}`, setor: i.setor })),
  ]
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
