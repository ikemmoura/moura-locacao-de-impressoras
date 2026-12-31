import { ErroAplicacao } from './erros'

export function impedirDataFutura(data: string, hoje: string, campo: string): void {
  if (data > hoje) throw new ErroAplicacao('invalido', 'A data não pode ser futura', campo)
}
