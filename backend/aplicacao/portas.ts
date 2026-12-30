import type { Cliente, IdentificacaoCliente, ResumoCliente } from '../../shared/dominio/cliente'
import type { ContagemPorStatus, Impressora, StatusImpressora } from '../../shared/dominio/impressora'
import type { Usuario } from '../../shared/dominio/usuario'

// Interfaces que a aplicação exige do mundo externo. A camada de infra as implementa.

export type RegistroAuditoria = {
  usuarioId: string
  acao: 'criar' | 'alterar' | 'importar'
  entidade: 'cliente' | 'impressora' | 'usuario'
  entidadeId: string | null
  dados: unknown
}

export type Recorte = { busca?: string; limite: number; pular: number }
export type Listagem<T> = { itens: T[]; total: number }

// Toda gravação recebe o registro de auditoria: os dois são salvos juntos, ou nenhum é.

export interface RepositorioClientes {
  listar(filtro: Recorte & { ativo?: boolean }): Promise<Listagem<ResumoCliente>>
  buscar(id: string): Promise<Cliente | undefined>
  identificacoes(): Promise<IdentificacaoCliente[]>
  contarAtivos(): Promise<number>
  inserir(clientes: Cliente[], auditoria: RegistroAuditoria): Promise<void>
  alterar(cliente: Cliente, auditoria: RegistroAuditoria): Promise<void>
}

export interface RepositorioImpressoras {
  listar(filtro: Recorte & { status?: StatusImpressora }): Promise<Listagem<Impressora>>
  buscar(id: string): Promise<Impressora | undefined>
  numerosDeSerie(): Promise<string[]>
  contarPorStatus(): Promise<ContagemPorStatus>
  inserir(impressoras: Impressora[], auditoria: RegistroAuditoria): Promise<void>
  alterar(impressora: Impressora, auditoria: RegistroAuditoria): Promise<void>
}

export interface RepositorioUsuarios {
  listar(): Promise<Usuario[]>
  buscar(id: string): Promise<Usuario | undefined>
  buscarPorEmail(email: string): Promise<Usuario | undefined>
  /** Grava somente se ainda não existir nenhum usuário. */
  inserirSeForOPrimeiro(usuario: Usuario): Promise<void>
  inserir(usuario: Usuario, auditoria: RegistroAuditoria): Promise<void>
  alterar(usuario: Usuario, auditoria: RegistroAuditoria): Promise<void>
}

export type GeradorDeId = () => string
