import {
  emUsoNaCompetencia,
  ultimaCompetenciaEmUso,
  type Contrato,
  type InstalacaoDetalhada,
} from './contrato'
import { diaNaCompetencia, formatarCompetencia, somarMeses } from './data'
import { valorDasPaginas } from './dinheiro'
import { nomeDaParcela } from './parcela'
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
  /** De um contrato, com o mês cobrado, de uma ordem de serviço ou de uma venda. */
  contratoId: string | null
  ordemId: string | null
  vendaId: string | null
  competencia: string | null
  vencimento: string
  /** Mais de uma só em ordens de serviço e vendas. */
  parcela: number
  parcelas: number
  totalCentavos: number
  status: StatusPagamento
  pagamento: Pagamento | null
  motivoCancelamento: string | null
  itens: ItemCobranca[]
}
/** Cada impressora só é cobrada uma vez por mês: `instalacaoIds` diz quais esta cobrança cobra. */
export type NovaCobranca = Cobranca & { instalacaoIds: string[] }
export type ResumoCobranca = Omit<Cobranca, 'itens'> & {
  contratoNumero: number | null
  ordemNumero: number | null
  vendaNumero: number | null
  clienteNome: string
}
export type CobrancaDetalhada = ResumoCobranca & { itens: ItemCobranca[] }
/** O que uma ordem de serviço ou venda mostra da sua cobrança. */
export type CobrancaDoDocumento = Pick<
  Cobranca,
  'id' | 'status' | 'vencimento' | 'pagamento' | 'totalCentavos' | 'parcela' | 'parcelas'
>
export type TotaisCobranca = Record<'aReceberCentavos' | 'atrasadoCentavos' | 'recebidoCentavos', number>

type Origem = Pick<
  ResumoCobranca,
  'competencia' | 'contratoNumero' | 'ordemNumero' | 'vendaNumero' | 'parcela' | 'parcelas'
>

/** "04/2026, contrato 7", "Ordem de serviço 12" ou "Venda 5, parcela 2 de 3". */
export function descreverOrigem(c: Origem) {
  const parcela = c.parcelas > 1 ? `, ${nomeDaParcela(c)}` : ''
  if (c.ordemNumero !== null) return `Ordem de serviço ${c.ordemNumero}${parcela}`
  if (c.vendaNumero !== null) return `Venda ${c.vendaNumero}${parcela}`
  return `${formatarCompetencia(c.competencia!)}, contrato ${c.contratoNumero}`
}

/** Vence no mês seguinte ao cobrado. */
export const vencimentoDe = (competencia: string, dia: number) =>
  diaNaCompetencia(somarMeses(competencia, 1), dia)

/** `leituraAnterior`: até onde as páginas já foram cobradas. */
export type InstalacaoACobrar = InstalacaoDetalhada & {
  leituraAnterior: number
  leituraAtual: number | null
  competenciasCobradas: string[]
}
export type ContratoACobrar = Contrato & { clienteNome: string; instalacoes: InstalacaoACobrar[] }

/** A situação de uma impressora ainda não cobrada no mês. */
export type ImpressoraDoMes = Pick<InstalacaoDetalhada, 'impressora' | 'numeroSerie' | 'setor'> & {
  /** Instalações que estes itens cobram. A última é a da impressora que ficou. */
  instalacaoIds: string[]
  /** Vazio enquanto falta algo para cobrar. */
  itens: ItemCobranca[]
  /** O que falta, ou `null` se está pronta. */
  motivo: string | null
}

/** Uma impressora ou, se houve troca no mês, a sequência delas: o cliente paga por uma só. */
type Posto = InstalacaoACobrar[]

/** Calcula as impressoras do mês ainda não cobradas e diz o que falta para cobrar cada uma. */
export function calcularCobranca(contrato: ContratoACobrar, competencia: string): ImpressoraDoMes[] {
  const impressoras = postosDoMes(contrato.instalacoes, competencia)
    .filter((posto) => !foiCobrado(posto, competencia))
    .map((posto): ImpressoraDoMes => {
      const motivo = oQueFalta(contrato, posto, competencia)
      const { impressora, numeroSerie, setor } = posto.at(-1)!
      return {
        impressora,
        numeroSerie,
        setor,
        instalacaoIds: posto.map((i) => i.id),
        itens: motivo ? [] : cobrarPosto(posto, competencia),
        motivo,
      }
    })
  if (somar(impressoras.flatMap((i) => i.itens))) return impressoras
  return impressoras.map((i) => ({ ...i, itens: [], motivo: i.motivo ?? 'O valor calculado é zero' }))
}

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
  if (!posto.at(-1)!.paginas) return null
  const anterior = somarMeses(competencia, -1)
  // Sem isto, as páginas de dois meses consumiriam a franquia de um só.
  const faltaCobrarAnterior =
    anterior >= contrato.primeiraCompetencia &&
    postosDoMes(contrato.instalacoes, anterior).some(
      (p) => p.some((i) => posto.includes(i)) && !foiCobrado(p, anterior),
    )
  if (faltaCobrarAnterior) return `Gere antes a cobrança de ${formatarCompetencia(anterior)}`
  return posto.every((i) => usoNoMes(i, competencia) !== null) ? null : 'Falta o contador'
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

  const impressas = posto.reduce((total, i) => total + usoNoMes(i, competencia)!, 0)
  const excedente = impressas - paginas.franquia
  if (excedente <= 0) return [mensal]
  const n = (valor: number) => valor.toLocaleString('pt-BR')
  const descricao = `Série ${numeroSerie}: ${n(excedente)} páginas excedentes (${n(impressas)} impressas, ${n(paginas.franquia)} na franquia)`
  return [mensal, { descricao, valorCentavos: valorDasPaginas(excedente, paginas.preco), setor }]
}

/** Páginas a cobrar. Valor fixo não conta; na retirada vale o contador final; `null` se falta a leitura. */
function usoNoMes(i: InstalacaoACobrar, competencia: string): number | null {
  if (!i.paginas) return 0
  const saiuNesteMes = i.retiradaEm && ultimaCompetenciaEmUso(i.retiradaEm) === competencia
  const fim = saiuNesteMes ? i.contadorFinal : i.leituraAtual
  return fim === null ? null : fim - i.leituraAnterior
}
