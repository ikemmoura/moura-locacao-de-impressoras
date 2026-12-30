import { competenciaDe, diaNaCompetencia, diasEntre, somarMeses } from './data'
import type { Pagamento, Situacao, StatusPagamento } from './pagamento'

export const CATEGORIAS_DESPESA = [
  'aluguel',
  'agua',
  'energia',
  'telefone',
  'pessoal',
  'impostos',
  'contabilidade',
  'equipamentos',
  'veiculos',
  'outras',
] as const
export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number]
export const NOME_CATEGORIA: Record<CategoriaDespesa, string> = {
  aluguel: 'Aluguel',
  agua: 'Água',
  energia: 'Energia',
  telefone: 'Internet e telefone',
  pessoal: 'Salários',
  impostos: 'Impostos',
  contabilidade: 'Contabilidade',
  equipamentos: 'Peças e equipamentos',
  veiculos: 'Veículos',
  outras: 'Outras',
}

type Identificacao = {
  descricao: string
  categoria: CategoriaDespesa
  fornecedor: string | null
  valorCentavos: number
  observacoes: string | null
}

/** Despesa que se repete todo mês e gera uma conta em cada um. */
export type DadosDespesaFixa = Identificacao & {
  /** Muda a cada mês, como água e luz: o valor cadastrado é só uma previsão. */
  valorVaria: boolean
  diaVencimento: number
  /** Primeiro e último mês, "AAAA-MM". */
  inicio: string
  fim: string | null
  ativa: boolean
}
export type DespesaFixa = DadosDespesaFixa & { id: string }

export type DadosConta = Identificacao & { vencimento: string }
export type Conta = DadosConta & {
  id: string
  /** Preenchidos quando a conta veio de uma despesa fixa. */
  despesaFixaId: string | null
  competencia: string | null
  /** Alguém já conferiu ou mudou esta conta: a despesa fixa não mexe mais nela. */
  ajustada: boolean
  status: StatusPagamento
  pagamento: Pagamento | null
  motivoCancelamento: string | null
}
/** `prevista`: o valor ainda é uma estimativa. */
export type ResumoConta = Conta & { prevista: boolean }
export type TotaisContas = Record<'aPagarCentavos' | 'atrasadoCentavos' | 'pagoCentavos', number>

export const NOME_SITUACAO_CONTA: Record<Situacao, string> = {
  aberta: 'A pagar',
  atrasada: 'Atrasada',
  paga: 'Paga',
  cancelada: 'Cancelada',
}

export const FORA_DO_PERIODO = 'Despesa fixa desativada ou fora do período'

/** O mês atual e o próximo, para a conta aparecer antes de estar perto de vencer. */
export function competenciasALancar(hoje: string): string[] {
  const atual = competenciaDe(hoje)
  return [atual, somarMeses(atual, 1)]
}

export const vigenteEm = (d: DadosDespesaFixa, competencia: string) =>
  d.ativa && competencia >= d.inicio && (!d.fim || competencia <= d.fim)

/** Mês sugerido para começar: o atual, a não ser que o dia já tenha passado. */
export function inicioSugerido(dia: number, hoje: string): string {
  const atual = competenciaDe(hoje)
  return diaNaCompetencia(atual, dia) < hoje ? somarMeses(atual, 1) : atual
}

export function contaDaDespesa(despesa: DespesaFixa, competencia: string, id: string): Conta {
  return {
    id,
    ...camposDaDespesa(despesa, competencia),
    despesaFixaId: despesa.id,
    competencia,
    ajustada: false,
    status: 'aberta',
    pagamento: null,
    motivoCancelamento: null,
  }
}

function camposDaDespesa(d: DespesaFixa, competencia: string): DadosConta {
  const { descricao, categoria, fornecedor, valorCentavos, observacoes } = d
  const vencimento = diaNaCompetencia(competencia, d.diaVencimento)
  return { descricao, categoria, fornecedor, valorCentavos, observacoes, vencimento }
}

/**
 * Leva uma mudança da despesa fixa para uma conta já lançada.
 * Devolve undefined se a conta não deve mudar: vencida, paga, conferida ou cancelada por alguém.
 */
export function sincronizarConta(conta: Conta, despesa: DespesaFixa, hoje: string): Conta | undefined {
  const mudaSozinha = conta.status === 'aberta' || conta.motivoCancelamento === FORA_DO_PERIODO
  if (!conta.competencia || conta.ajustada || conta.vencimento < hoje || !mudaSozinha) return undefined
  if (!vigenteEm(despesa, conta.competencia))
    return { ...conta, status: 'cancelada', motivoCancelamento: FORA_DO_PERIODO }
  return contaDaDespesa(despesa, conta.competencia, conta.id)
}

/** Quantos dias antes do vencimento a conta entra na lista de avisos. */
export const DIAS_DE_ANTECEDENCIA = 7
const DIAS_COM_EMAIL = [7, 3, 0]

/** Contas atrasadas são lembradas todo dia; as demais, só nos dias combinados. */
export function mereceEmail(vencimento: string, hoje: string): boolean {
  const dias = diasEntre(hoje, vencimento)
  return dias < 0 || DIAS_COM_EMAIL.includes(dias)
}

export function descreverPrazo(vencimento: string, hoje: string): string {
  const dias = diasEntre(hoje, vencimento)
  if (dias === 0) return 'Vence hoje'
  if (dias === 1) return 'Vence amanhã'
  if (dias === -1) return 'Venceu ontem'
  return dias > 0 ? `Vence em ${dias} dias` : `Venceu há ${-dias} dias`
}
