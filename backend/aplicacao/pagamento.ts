import type { Pagamento } from '../../shared/dominio/pagamento'
import { ErroAplicacao } from './erros'

export function impedirPagamentoFuturo({ data }: Pagamento, hoje: string) {
  if (data > hoje) throw new ErroAplicacao('invalido', 'A data do pagamento não pode ser futura', 'data')
}
