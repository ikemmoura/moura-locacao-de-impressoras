import type { Cliente, IdentificacaoCliente, ResumoCliente } from '../../shared/dominio/cliente'
import type { ContagemPorStatus, Impressora, StatusImpressora } from '../../shared/dominio/impressora'
import type {
  Cobranca,
  CobrancaDetalhada,
  ContratoACobrar,
  NovaCobranca,
  ResumoCobranca,
  TotaisCobranca,
} from '../../shared/dominio/cobranca'
import { SITUACOES, type Situacao } from '../../shared/dominio/pagamento'
import type { Contrato, ContratoDetalhado, Instalacao, ResumoContrato } from '../../shared/dominio/contrato'
import type {
  CategoriaDespesa,
  Conta,
  DespesaFixa,
  ResumoConta,
  TotaisContas,
} from '../../shared/dominio/despesa'
import type { CategoriaProduto, Movimento, MovimentoDetalhado, Produto } from '../../shared/dominio/estoque'
import type { Leitura, LeituraDoMes } from '../../shared/dominio/leitura'
import type {
  Manutencao,
  ManutencaoDetalhada,
  ResumoManutencao,
  StatusManutencao,
} from '../../shared/dominio/manutencao'
import type { Modelo, ModeloCadastrado } from '../../shared/dominio/modelo'
import type { Usuario } from '../../shared/dominio/usuario'

// Interfaces que a aplicação exige do mundo externo. A camada de infra as implementa.

export type RegistroAuditoria = {
  /** null: feito pela rotina diária. */
  usuarioId: string | null
  acao:
    | 'criar'
    | 'alterar'
    | 'importar'
    | 'instalar'
    | 'retirar'
    | 'reajustar'
    | 'encerrar'
    | 'receber'
    | 'pagar'
    | 'reabrir'
    | 'cancelar'
    | 'concluir'
    | 'movimentar'
  entidade:
    | 'cliente'
    | 'impressora'
    | 'usuario'
    | 'contrato'
    | 'leitura'
    | 'cobranca'
    | 'despesa-fixa'
    | 'conta'
    | 'produto'
    | 'modelo'
    | 'manutencao'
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

export interface RepositorioModelos {
  listar(filtro: Recorte): Promise<Listagem<Modelo>>
  buscar(id: string): Promise<Modelo | undefined>
  nomes(): Promise<Pick<Modelo, 'marca' | 'modelo'>[]>
  inserir(modelos: ModeloCadastrado[], auditoria: RegistroAuditoria): Promise<void>
  alterar(modelo: ModeloCadastrado, auditoria: RegistroAuditoria): Promise<void>
}

/** `livre`: pode ser instalada em um contrato. */
export type FiltroImpressoras = { modeloId?: string; livre?: boolean }

export interface RepositorioImpressoras {
  listar(filtro: Recorte & FiltroImpressoras): Promise<Listagem<Impressora>>
  buscar(id: string): Promise<Impressora | undefined>
  buscarPorSerie(numeroSerie: string): Promise<Impressora | undefined>
  contarPorStatus(): Promise<ContagemPorStatus>
  inserir(impressora: Impressora, auditoria: RegistroAuditoria): Promise<void>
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
  /** Meses em que a impressora instalada já foi cobrada. */
  competenciasCobradas(instalacaoId: string): Promise<string[]>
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
    /** Máquina que ganhou número de série agora, gravada junto. */
    nova?: Impressora,
  ): Promise<void>
}

export interface RepositorioLeituras {
  doMes(competencia: string): Promise<LeituraDoMes[]>
  daInstalacao(instalacaoId: string): Promise<{ instalacao: Instalacao; leituras: Leitura[] } | undefined>
  gravar(leitura: Leitura, auditoria: RegistroAuditoria): Promise<void>
}

export type FiltroCobrancas = { competencia?: string; situacao?: Situacao; hoje: string }

export interface RepositorioCobrancas {
  listar(filtro: Recorte & FiltroCobrancas): Promise<Listagem<ResumoCobranca>>
  buscar(id: string): Promise<CobrancaDetalhada | undefined>
  /** Contratos vigentes na competência, com o que já foi cobrado de cada impressora. */
  contratosACobrar(competencia: string): Promise<ContratoACobrar[]>
  /** Recebido é o que foi pago no mês de `hoje`. */
  totais(hoje: string): Promise<TotaisCobranca>
  inserir(cobrancas: NovaCobranca[], auditoria: RegistroAuditoria): Promise<void>
  /** Cancelar libera as impressoras para cobrar o mês de novo. */
  alterar(cobranca: Cobranca, auditoria: RegistroAuditoria): Promise<void>
}

export interface RepositorioDespesasFixas {
  listar(): Promise<DespesaFixa[]>
  buscar(id: string): Promise<DespesaFixa | undefined>
  /** Contas de uma despesa a partir da competência. */
  contasLancadas(despesaId: string, desde: string): Promise<Conta[]>
  /** O que já foi lançado, de todas as despesas, a partir da competência. */
  lancadasDesde(competencia: string): Promise<Pick<Conta, 'despesaFixaId' | 'competencia'>[]>
  /** Cria ou altera a despesa junto com as contas dela. */
  gravar(despesa: DespesaFixa, contas: Conta[], auditoria: RegistroAuditoria): Promise<void>
  lancar(contas: Conta[], auditoria: RegistroAuditoria): Promise<void>
}

/** "pendentes" junta as contas a pagar e as atrasadas. */
export const FILTROS_SITUACAO_CONTA = ['pendentes', ...SITUACOES, 'todas'] as const
export type FiltroSituacaoConta = (typeof FILTROS_SITUACAO_CONTA)[number]
export type FiltroContas = { situacao: FiltroSituacaoConta; categoria?: CategoriaDespesa; hoje: string }

export interface RepositorioContas {
  listar(filtro: Recorte & FiltroContas): Promise<Listagem<ResumoConta>>
  /** Contas em aberto com vencimento até a data, inclusive as atrasadas. */
  abertasAte(data: string): Promise<ResumoConta[]>
  buscar(id: string): Promise<Conta | undefined>
  /** Pago é o que saiu no mês de `hoje`. */
  totais(hoje: string): Promise<TotaisContas>
  inserir(conta: Conta, auditoria: RegistroAuditoria): Promise<void>
  alterar(conta: Conta, auditoria: RegistroAuditoria): Promise<void>
}

export const FILTROS_SITUACAO_PRODUTO = ['ativos', 'acabando', 'inativos'] as const
export type FiltroSituacaoProduto = (typeof FILTROS_SITUACAO_PRODUTO)[number]
export type FiltroProdutos = { situacao: FiltroSituacaoProduto; categoria?: CategoriaProduto }

export interface RepositorioEstoque {
  listar(filtro: Recorte & FiltroProdutos): Promise<Listagem<Produto>>
  buscar(id: string): Promise<Produto | undefined>
  contarAcabando(): Promise<number>
  inserir(produto: Produto, auditoria: RegistroAuditoria): Promise<void>
  /** Não altera saldo nem custo. */
  alterar(produto: Produto, auditoria: RegistroAuditoria): Promise<void>
  movimentos(produtoId: string, recorte: Recorte): Promise<Listagem<MovimentoDetalhado>>
  buscarMovimento(id: string): Promise<Movimento | undefined>
  /** Grava o movimento e atualiza o produto. Recusa saldo negativo e devolver duas vezes. */
  movimentar(movimento: Movimento, novoCusto: number, auditoria: RegistroAuditoria): Promise<void>
}

export interface RepositorioManutencoes {
  listar(filtro: Recorte & { status?: StatusManutencao }): Promise<Listagem<ResumoManutencao>>
  buscar(id: string): Promise<Manutencao | undefined>
  detalhar(id: string): Promise<ManutencaoDetalhada | undefined>
  contarAbertas(): Promise<number>
  /** Instalação em que a impressora está agora, se estiver com um cliente. */
  instalacaoAtual(impressoraId: string): Promise<string | undefined>
  /** O número do chamado é definido na gravação. Grava também o status da impressora. */
  inserir(
    manutencao: Omit<Manutencao, 'numero'>,
    statusImpressora: StatusImpressora,
    auditoria: RegistroAuditoria,
  ): Promise<void>
  alterar(
    manutencao: Manutencao,
    statusImpressora: StatusImpressora,
    auditoria: RegistroAuditoria,
  ): Promise<void>
}

export type MensagemDeEmail = { para: string; assunto: string; texto: string }
export interface Carteiro {
  enviar(mensagem: MensagemDeEmail): Promise<void>
}

export type GeradorDeId = () => string
/** Data de hoje, "AAAA-MM-DD". */
export type Relogio = () => string
