import type { Cobranca, ItemCobranca } from './cobranca'
import type { Cliente } from './cliente'

export const STATUS_ORDEM = ['aberta', 'pronta', 'entregue', 'cancelada'] as const
export type StatusOrdem = (typeof STATUS_ORDEM)[number]
export const NOME_STATUS_ORDEM: Record<StatusOrdem, string> = {
  aberta: 'Aberta',
  pronta: 'Pronta',
  entregue: 'Entregue',
  cancelada: 'Cancelada',
}

/** Um produto do estoque usado no serviço. Guarda o nome e o preço do dia. */
export type Peca = {
  produtoId: string
  descricao: string
  quantidade: number
  /** Preço de uma unidade. */
  valorCentavos: number
}

/** O que se anota quando o equipamento chega. */
export type DadosRecepcao = {
  equipamento: string
  numeroSerie: string | null
  defeito: string
  observacoes: string | null
}
export type Ordem = DadosRecepcao & {
  id: string
  numero: number
  clienteId: string
  servico: string | null
  pecas: Peca[]
  maoDeObraCentavos: number
  status: StatusOrdem
  abertaEm: string
  entregueEm: string | null
  /** Muda a cada gravação: impede que duas ao mesmo tempo movam o estoque em dobro. */
  versao: number
}
export type ResumoOrdem = Pick<Ordem, 'id' | 'numero' | 'equipamento' | 'status' | 'abertaEm'> & {
  clienteNome: string
  totalCentavos: number
}
export type OrdemDetalhada = Ordem & {
  cliente: Pick<Cliente, 'nome' | 'documento' | 'telefone' | 'enderecos'>
  /** A que está valendo; `null` antes da entrega, sem valor a cobrar ou se foi cancelada. */
  cobranca: Pick<Cobranca, 'id' | 'status' | 'vencimento' | 'pagamento'> | null
}

/** Enquanto está em andamento, a ordem pode ser alterada. */
export const emAndamento = ({ status }: Pick<Ordem, 'status'>) => status === 'aberta' || status === 'pronta'

export const valorDaPeca = ({ quantidade, valorCentavos }: Peca) => quantidade * valorCentavos

export const totalDaOrdem = ({ pecas, maoDeObraCentavos }: Pick<Ordem, 'pecas' | 'maoDeObraCentavos'>) =>
  pecas.reduce((total, p) => total + valorDaPeca(p), maoDeObraCentavos)

/** Quanto muda o saldo de cada produto quando as peças passam de `antes` para `depois`. */
export function variacoesDoEstoque(antes: Peca[], depois: Peca[]): Map<string, number> {
  const variacoes = new Map<string, number>()
  const somar = (produtoId: string, n: number) =>
    variacoes.set(produtoId, (variacoes.get(produtoId) ?? 0) + n)
  antes.forEach((p) => somar(p.produtoId, p.quantidade))
  depois.forEach((p) => somar(p.produtoId, -p.quantidade))
  return new Map([...variacoes].filter(([, n]) => n !== 0))
}

export function itensDaCobranca(ordem: Pick<Ordem, 'pecas' | 'maoDeObraCentavos'>): ItemCobranca[] {
  const pecas = ordem.pecas.map((p) => ({
    descricao: `${p.quantidade}x ${p.descricao}`,
    valorCentavos: valorDaPeca(p),
  }))
  const maoDeObra = { descricao: 'Mão de obra', valorCentavos: ordem.maoDeObraCentavos }
  return maoDeObra.valorCentavos ? [maoDeObra, ...pecas] : pecas
}
