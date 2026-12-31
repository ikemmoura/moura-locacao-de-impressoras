export const PAPEIS = ['admin', 'financeiro', 'tecnico'] as const
export type Papel = (typeof PAPEIS)[number]

export const NOME_PAPEL: Record<Papel, string> = {
  admin: 'Administrador',
  financeiro: 'Financeiro',
  tecnico: 'Técnico',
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

/**
 * Quem pode alterar cada área. Consultar clientes e impressoras é livre para todo usuário ativo;
 * nas demais, quem não altera também não consulta.
 */
const QUEM_EDITA: Record<Area, readonly Papel[]> = {
  clientes: ['admin', 'financeiro'],
  impressoras: ['admin', 'financeiro', 'tecnico'],
  importacao: ['admin', 'financeiro'],
  usuarios: ['admin'],
  contratos: ['admin', 'financeiro'],
  leituras: ['admin', 'financeiro', 'tecnico'],
  cobrancas: ['admin', 'financeiro'],
  despesas: ['admin', 'financeiro'],
  estoque: ['admin', 'financeiro', 'tecnico'],
  ordens: ['admin', 'financeiro', 'tecnico'],
  vendas: ['admin', 'financeiro'],
}

export function podeEditar(papel: Papel, area: Area): boolean {
  return QUEM_EDITA[area].includes(papel)
}

/** Um administrador não pode se trancar para fora do sistema. */
export function perderiaOProprioAcesso(atual: Usuario, novo: DadosUsuario): boolean {
  return !novo.ativo || novo.papel !== atual.papel || novo.email !== atual.email
}
