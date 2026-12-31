import {
  emUsoNaCompetencia,
  ultimaCompetenciaEmUso,
  type Contadores,
  type Contrato,
  type InstalacaoDetalhada,
} from './contrato'
import { diaNaCompetencia, formatarCompetencia, somarMeses } from './data'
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
/** Cada impressora só é cobrada uma vez por mês: `instalacaoIds` diz quais esta cobrança cobra. */
export type NovaCobranca = Cobranca & { instalacaoIds: string[] }
export type ResumoCobranca = Omit<Cobranca, 'itens'> & { contratoNumero: number; clienteNome: string }
export type CobrancaDetalhada = ResumoCobranca & { itens: ItemCobranca[] }
export type TotaisCobranca = Record<'aReceberCentavos' | 'atrasadoCentavos' | 'recebidoCentavos', number>

/** Vence no mês seguinte ao cobrado. */
export const vencimentoDe = (competencia: string, dia: number) =>
  diaNaCompetencia(somarMeses(competencia, 1), dia)

/** `leituraAnterior`: até onde as páginas já foram cobradas. */
export type InstalacaoACobrar = InstalacaoDetalhada & {
  leituraAnterior: Contadores
  leituraAtual: Contadores | null
  competenciasCobradas: string[]
}
export type ContratoACobrar = Contrato & { clienteNome: string; instalacoes: InstalacaoACobrar[] }

export type ImpressoraPendente = Pick<InstalacaoDetalhada, 'impressora' | 'numeroSerie' | 'setor' | 'local'>
/** `impressoras` fica vazia quando o motivo é do contrato todo. */
export type Pendencia = { motivo: string; faltaLeitura: boolean; impressoras: ImpressoraPendente[] }
export type ResultadoCalculo = {
  itens: ItemCobranca[]
  /** Instalações que estes itens cobram. */
  instalacaoIds: string[]
  pendencias: Pendencia[]
}

/** Uma impressora ou, se houve troca no mês, a sequência delas: o cliente paga por uma só. */
type Posto = InstalacaoACobrar[]

/** Cobra as impressoras do mês que estão prontas e diz o que falta para cobrar as outras. */
export function calcularCobranca(contrato: ContratoACobrar, competencia: string): ResultadoCalculo {
  const postos = postosDoMes(contrato.instalacoes, competencia)
  if (!postos.length) return soPendencia('Nenhuma impressora instalada neste mês')

  const aCobrar = postos.filter((p) => !foiCobrado(p, competencia))
  const porMotivo = Map.groupBy(aCobrar, (p) => oQueFalta(contrato, p, competencia))
  const prontos = porMotivo.get(null) ?? []
  const itens = prontos.flatMap((p) => cobrarPosto(p, competencia))
  if (prontos.length && !somar(itens)) return soPendencia('O valor calculado é zero')

  const pendencias = [...porMotivo].flatMap(([motivo, postos]) =>
    motivo ? [{ motivo, faltaLeitura: motivo === FALTA_LEITURA, impressoras: postos.map(identificar) }] : [],
  )
  return { itens, instalacaoIds: prontos.flat().map((i) => i.id), pendencias }
}

const FALTA_LEITURA = 'Falta a leitura do mês'

const soPendencia = (motivo: string): ResultadoCalculo => ({
  itens: [],
  instalacaoIds: [],
  pendencias: [{ motivo, faltaLeitura: false, impressoras: [] }],
})

export const somar = (itens: ItemCobranca[]) => itens.reduce((total, i) => total + i.valorCentavos, 0)

/** É troca quando outra entra no mesmo setor, no dia da retirada ou depois, dentro do mês. */
function postosDoMes(instalacoes: InstalacaoACobrar[], competencia: string): Posto[] {
  const postos: Posto[] = []
  const emUso = instalacoes.filter((i) => emUsoNaCompetencia(i, competencia))
  for (const nova of emUso.toSorted((a, b) => a.instaladaEm.localeCompare(b.instaladaEm))) {
    const posto = postos.find((p) => foiTrocadaPor(p.at(-1)!, nova))
    if (posto) posto.push(nova)
    else postos.push([nova])
  }
  return postos
}

const foiTrocadaPor = (antiga: InstalacaoACobrar, nova: InstalacaoACobrar) =>
  antiga.retiradaEm !== null && antiga.retiradaEm <= nova.instaladaEm && antiga.setor === nova.setor

const foiCobrado = (posto: Posto, competencia: string) =>
  posto.some((i) => i.competenciasCobradas.includes(competencia))

function oQueFalta(contrato: ContratoACobrar, posto: Posto, competencia: string): string | null {
  if (contrato.modalidade === 'fixo') return null
  const anterior = somarMeses(competencia, -1)
  // Sem isto, as páginas de dois meses consumiriam a franquia de um só.
  const faltaCobrarAnterior =
    anterior >= contrato.primeiraCompetencia &&
    postosDoMes(contrato.instalacoes, anterior).some(
      (p) => p.some((i) => posto.includes(i)) && !foiCobrado(p, anterior),
    )
  if (faltaCobrarAnterior) return `Gere antes a cobrança de ${formatarCompetencia(anterior)}`
  return posto.every((i) => usoNoMes(i, competencia)) ? null : FALTA_LEITURA
}

const identificar = (posto: Posto): ImpressoraPendente => {
  const { impressora, numeroSerie, setor, local } = posto.at(-1)!
  return { impressora, numeroSerie, setor, local }
}

/** O valor do mês inteiro e, por páginas, o que passou da franquia. Vale a impressora que ficou. */
function cobrarPosto(posto: Posto, competencia: string): ItemCobranca[] {
  const { impressora, numeroSerie, setor, valorMensalCentavos, paginas } = posto.at(-1)!
  const trocadas = posto.slice(0, -1).map((i) => i.numeroSerie)
  const troca = trocadas.length ? ` (no lugar de ${trocadas.join(', ')})` : ''
  const mensal = {
    descricao: `${impressora}, série ${numeroSerie}${troca}`,
    valorCentavos: valorMensalCentavos,
    setor,
  }
  if (!paginas) return [mensal]

  const usos = posto.map((i) => usoNoMes(i, competencia)!)
  const impressas = (tipo: keyof Contadores) => usos.reduce((total, uso) => total + uso[tipo], 0)
  const excedentes = [
    ...cobrarExcedente('P&B', impressas('pb'), paginas.franquiaPb, paginas.precoPb),
    ...cobrarExcedente('coloridas', impressas('cor'), paginas.franquiaCor, paginas.precoCor),
  ]
  return [
    mensal,
    ...excedentes.map((e) => ({ ...e, descricao: `Série ${numeroSerie}: ${e.descricao}`, setor })),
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
