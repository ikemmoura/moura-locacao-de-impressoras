export const PAPEIS = ['admin', 'funcionario'] as const
export type Papel = (typeof PAPEIS)[number]

export const NOME_PAPEL: Record<Papel, string> = {
  admin: 'Administrador',
  funcionario: 'Funcionário',
}

export type DadosUsuario = { email: string; nome: string; papel: Papel; ativo: boolean }
export type Usuario = DadosUsuario & { id: string }

export type Area =
  | 'clientes'
  | 'impressoras'
  | 'importacao'
  | 'usuarios'
  | 'contratos'
  | 'leituras'
  | 'cobrancas'
  | 'despesas'
  | 'estoque'
  | 'ordens'
  | 'vendas'
  /** Os totais de quanto a empresa recebeu, gastou e tem a receber. */
  | 'faturamento'

/** O funcionário usa o sistema todo, menos estas áreas. */
const SO_ADMINISTRADOR: readonly Area[] = ['usuarios', 'faturamento']

export function podeUsar(papel: Papel, area: Area): boolean {
  return papel === 'admin' || !SO_ADMINISTRADOR.includes(area)
}

/** Um administrador não pode se trancar para fora do sistema. */
export function perderiaOProprioAcesso(atual: Usuario, novo: DadosUsuario): boolean {
  return !novo.ativo || novo.papel !== atual.papel || novo.email !== atual.email
}
