import type { Cliente, IdentificacaoCliente, ResumoCliente } from '../../shared/dominio/cliente'
import type { ContagemPorStatus, Impressora, StatusImpressora } from '../../shared/dominio/impressora'
import type {
  Cobranca,
  CobrancaDetalhada,
  ContratoACobrar,
  ResumoCobranca,
  SituacaoCobranca,
  TotaisCobranca,
} from '../../shared/dominio/cobranca'
import type { Contrato, ContratoDetalhado, Instalacao, ResumoContrato } from '../../shared/dominio/contrato'
import type { Leitura, LeituraDoMes } from '../../shared/dominio/leitura'
import type { Usuario } from '../../shared/dominio/usuario'

// Interfaces que a aplicação exige do mundo externo. A camada de infra as implementa.

export type RegistroAuditoria = {
  usuarioId: string
  acao:
    | 'criar'
    | 'alterar'
    | 'importar'
    | 'instalar'
    | 'retirar'
    | 'reajustar'
    | 'encerrar'
    | 'receber'
    | 'reabrir'
    | 'cancelar'
  entidade: 'cliente' | 'impressora' | 'usuario' | 'contrato' | 'leitura' | 'cobranca'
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
  listar(filtro: Recorte & { status?: StatusImpressora; livre?: boolean }): Promise<Listagem<Impressora>>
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

export interface RepositorioContratos {
  listar(filtro: Recorte & { ativo?: boolean }): Promise<Listagem<ResumoContrato>>
  buscar(id: string): Promise<ContratoDetalhado | undefined>
  competenciasCobradas(contratoId: string): Promise<string[]>
  clienteTemContratoAtivo(clienteId: string): Promise<boolean>
  impressoraEstaInstalada(impressoraId: string): Promise<boolean>
  /** O número do contrato é definido na gravação. */
  inserir(contrato: Omit<Contrato, 'numero'>, auditoria: RegistroAuditoria): Promise<void>
  /** Grava o contrato e, se informadas, as instalações alteradas junto com ele. */
  alterar(contrato: Contrato, instalacoes: Instalacao[], auditoria: RegistroAuditoria): Promise<void>
  /** Grava a instalação nova ou alterada e o status da impressora. */
  gravarInstalacao(
    instalacao: Instalacao,
    statusImpressora: StatusImpressora,
    auditoria: RegistroAuditoria,
  ): Promise<void>
}

export interface RepositorioLeituras {
  doMes(competencia: string): Promise<LeituraDoMes[]>
  daInstalacao(instalacaoId: string): Promise<{ instalacao: Instalacao; leituras: Leitura[] } | undefined>
  gravar(leitura: Leitura, auditoria: RegistroAuditoria): Promise<void>
}

export type FiltroCobrancas = { competencia?: string; situacao?: SituacaoCobranca; hoje: string }

export interface RepositorioCobrancas {
  listar(filtro: Recorte & FiltroCobrancas): Promise<Listagem<ResumoCobranca>>
  buscar(id: string): Promise<CobrancaDetalhada | undefined>
  /** Contratos vigentes na competência que ainda não têm cobrança dela. */
  contratosACobrar(competencia: string): Promise<ContratoACobrar[]>
  /** Recebido é o que foi pago no mês de `hoje`. */
  totais(hoje: string): Promise<TotaisCobranca>
  inserir(cobrancas: Cobranca[], auditoria: RegistroAuditoria): Promise<void>
  alterar(cobranca: Cobranca, auditoria: RegistroAuditoria): Promise<void>
}

export type GeradorDeId = () => string
/** Data de hoje, "AAAA-MM-DD". */
export type Relogio = () => string
