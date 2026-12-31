export const CATEGORIAS_PRODUTO = ['toner', 'peca', 'papel', 'outro'] as const
export type CategoriaProduto = (typeof CATEGORIAS_PRODUTO)[number]
export const NOME_CATEGORIA_PRODUTO: Record<CategoriaProduto, string> = {
  toner: 'Toner e tinta',
  peca: 'Peça',
  papel: 'Papel',
  outro: 'Outro',
}

export type DadosProduto = {
  nome: string
  categoria: CategoriaProduto
  /** Modelos de impressora que usam o produto. */
  serveEm: string | null
  /** Avisa quando o saldo chega a esta quantidade. Zero desliga o aviso. */
  avisarEm: number
  observacoes: string | null
  ativo: boolean
}
/** Saldo e custo só mudam por movimento. O custo de uma unidade é a média das compras. */
export type Produto = DadosProduto & { id: string; saldo: number; custoCentavos: number }

export const TIPOS_MOVIMENTO = ['entrada', 'saida', 'contagem', 'devolucao'] as const
export type TipoMovimento = (typeof TIPOS_MOVIMENTO)[number]
export const NOME_MOVIMENTO: Record<TipoMovimento, string> = {
  entrada: 'Compra',
  saida: 'Saída',
  contagem: 'Contagem',
  devolucao: 'Devolução',
}

export type Movimento = {
  id: string
  produtoId: string
  tipo: TipoMovimento
  /** Negativa quando sai do estoque. */
  quantidade: number
  /** Custo de uma unidade no momento do movimento. */
  custoCentavos: number
  data: string
  /** Impressora que recebeu o produto. */
  impressoraId: string | null
  manutencaoId: string | null
  /** A saída que esta devolução desfaz. */
  devolucaoDe: string | null
  observacao: string | null
}
export type MovimentoDetalhado = Movimento & {
  impressora: string | null
  manutencaoNumero: number | null
  devolvido: boolean
}

export const estaAcabando = ({ ativo, avisarEm, saldo }: Produto) =>
  ativo && avisarEm > 0 && saldo <= avisarEm

type EfeitoNoSaldo = Pick<Movimento, 'tipo' | 'quantidade' | 'custoCentavos'>

/** O produto depois do movimento. Contagens e saídas não mudam o custo. */
export function aplicarMovimento(
  produto: Produto,
  { tipo, quantidade, custoCentavos }: EfeitoNoSaldo,
): Produto {
  const saldo = produto.saldo + quantidade
  if (tipo !== 'entrada' && tipo !== 'devolucao') return { ...produto, saldo }
  const valorTotal = produto.saldo * produto.custoCentavos + quantidade * custoCentavos
  return { ...produto, saldo, custoCentavos: Math.round(valorTotal / saldo) }
}
