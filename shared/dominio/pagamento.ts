// O que vale tanto para o que se recebe (cobranças) quanto para o que se paga (contas).

export const FORMAS_PAGAMENTO = ['pix', 'boleto', 'transferencia', 'dinheiro', 'cartao'] as const
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]
export const NOME_FORMA: Record<FormaPagamento, string> = {
  pix: 'Pix',
  boleto: 'Boleto',
  transferencia: 'Transferência',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
}
export type Pagamento = { data: string; valorCentavos: number; forma: FormaPagamento }

export const STATUS_PAGAMENTO = ['aberta', 'paga', 'cancelada'] as const
export type StatusPagamento = (typeof STATUS_PAGAMENTO)[number]
export const SITUACOES = ['aberta', 'atrasada', 'paga', 'cancelada'] as const
export type Situacao = (typeof SITUACOES)[number]

export function situacaoDe(
  { status, vencimento }: { status: StatusPagamento; vencimento: string },
  hoje: string,
): Situacao {
  return status === 'aberta' && vencimento < hoje ? 'atrasada' : status
}
