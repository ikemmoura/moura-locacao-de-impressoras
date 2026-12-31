export type DadosProduto = {
  nome: string
  /** Avisa quando o saldo chega a esta quantidade. Zero desliga o aviso. */
  avisarEm: number
  /** Preço de venda, sugerido nas vendas e ordens de serviço. */
  precoCentavos: number | null
}
/** O saldo só muda por movimento. O dinheiro das compras fica em Despesas. */
export type Produto = DadosProduto & { id: string; saldo: number }

export const TIPOS_MOVIMENTO = ['entrada', 'saida', 'contagem'] as const
export type TipoMovimento = (typeof TIPOS_MOVIMENTO)[number]
export const NOME_MOVIMENTO: Record<TipoMovimento, string> = {
  entrada: 'Entrou',
  saida: 'Saiu',
  contagem: 'Acerto',
}

export type Movimento = {
  id: string
  produtoId: string
  tipo: TipoMovimento
  /** Negativa quando sai do estoque. */
  quantidade: number
  data: string
  /** De onde veio, quando não foi à mão: "OS 12" ou "Venda 5". */
  origem: string | null
}

export const estaAcabando = ({ avisarEm, saldo }: Pick<Produto, 'avisarEm' | 'saldo'>) =>
  avisarEm > 0 && saldo <= avisarEm

/** Quanto somar ao saldo quando `quantidade` unidades entram ou saem. */
export const variacaoDoSaldo = (tipo: 'entrada' | 'saida', quantidade: number) =>
  tipo === 'saida' ? -quantidade : quantidade
