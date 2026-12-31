import type { Cliente, IdentificacaoCliente, ResumoCliente } from '../../shared/dominio/cliente'
import type { Impressora } from '../../shared/dominio/impressora'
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
import type { Movimento, Produto } from '../../shared/dominio/estoque'
import type { Leitura, LeituraDoMes } from '../../shared/dominio/leitura'
import type { Modelo, ModeloCadastrado, TotaisDeImpressoras } from '../../shared/dominio/modelo'
import { STATUS_ORDEM, type Ordem, type OrdemDetalhada, type ResumoOrdem } from '../../shared/dominio/ordem'
import type { ResumoVenda, Venda, VendaDetalhada } from '../../shared/dominio/venda'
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
    | 'movimentar'
    | 'excluir'
    | 'entregar'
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
    | 'ordem'
    | 'venda'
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
  buscarVarios(ids: string[]): Promise<Modelo[]>
  nomes(): Promise<Pick<Modelo, 'marca' | 'modelo'>[]>
  totais(): Promise<TotaisDeImpressoras>
  inserir(modelos: ModeloCadastrado[], auditoria: RegistroAuditoria): Promise<void>
  alterar(modelo: ModeloCadastrado, auditoria: RegistroAuditoria): Promise<void>
}

export interface RepositorioImpressoras {
  buscarPorSeries(numerosSerie: string[]): Promise<Impressora[]>
  /** Do modelo, as que não estão em um contrato. */
  seriesLivres(modeloId: string): Promise<string[]>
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

/** `nova`: máquina que ganhou número de série agora, gravada junto. */
export type NovaInstalacao = { instalacao: Instalacao; nova?: Impressora }

export interface RepositorioContratos {
  listar(filtro: Recorte & { ativo?: boolean }): Promise<Listagem<ResumoContrato>>
  buscar(id: string): Promise<ContratoDetalhado | undefined>
  /** Meses em que a impressora instalada já foi cobrada. */
  competenciasCobradas(instalacaoId: string): Promise<string[]>
  clienteTemContratoAtivo(clienteId: string): Promise<boolean>
  /** Destas impressoras, quais estão em um contrato. */
  impressorasInstaladas(impressoraIds: string[]): Promise<string[]>
  /** Grava o contrato e as impressoras dele. O número é definido na gravação. */
  inserir(
    contrato: Omit<Contrato, 'numero'>,
    instalacoes: NovaInstalacao[],
    auditoria: RegistroAuditoria,
  ): Promise<void>
  /** Grava o contrato e, se informadas, as instalações alteradas junto com ele. */
  alterar(contrato: Contrato, instalacoes: Instalacao[], auditoria: RegistroAuditoria): Promise<void>
  /** Grava a instalação nova ou alterada. */
  gravarInstalacao(
    instalacao: Instalacao,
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

export type AlteracaoDeCobranca = Pick<Cobranca, 'id' | 'status' | 'pagamento' | 'motivoCancelamento'>

export interface RepositorioCobrancas {
  listar(filtro: Recorte & FiltroCobrancas): Promise<Listagem<ResumoCobranca>>
  buscar(id: string): Promise<CobrancaDetalhada | undefined>
  /** Todas do mês, menos as canceladas. */
  validasDoMes(competencia: string): Promise<ResumoCobranca[]>
  /** Contratos vigentes na competência, com o que já foi cobrado de cada impressora. */
  contratosACobrar(competencia: string): Promise<ContratoACobrar[]>
  /** Recebido é o que foi pago no mês de `hoje`. */
  totais(hoje: string): Promise<TotaisCobranca>
  inserir(cobrancas: NovaCobranca[], auditoria: RegistroAuditoria): Promise<void>
  /** Cancelar libera as impressoras para cobrar o mês de novo. */
  alterar(cobranca: AlteracaoDeCobranca, auditoria: RegistroAuditoria): Promise<void>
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

/** O saldo muda junto com o movimento, e o banco recusa saldo negativo. */
export interface RepositorioEstoque {
  listar(filtro: Recorte & { soAcabando: boolean }): Promise<Listagem<Produto>>
  buscar(id: string): Promise<Produto | undefined>
  buscarVarios(ids: string[]): Promise<Produto[]>
  contarAcabando(): Promise<number>
  /** Do mais novo para o mais antigo. */
  ultimosMovimentos(produtoId: string): Promise<Movimento[]>
  inserir(produto: Produto, inicial: Movimento | null, auditoria: RegistroAuditoria): Promise<void>
  alterar(produto: Produto, correcao: Movimento | null, auditoria: RegistroAuditoria): Promise<void>
  movimentar(movimento: Movimento, auditoria: RegistroAuditoria): Promise<void>
  /** Apaga também os movimentos. */
  excluir(id: string, auditoria: RegistroAuditoria): Promise<void>
}

/** "andamento" junta as abertas e as prontas. */
export const FILTROS_ORDEM = ['andamento', ...STATUS_ORDEM, 'todas'] as const
export type FiltroOrdem = (typeof FILTROS_ORDEM)[number]

/** O que muda junto com uma ordem de serviço ou venda, na mesma gravação. */
export type Efeitos = {
  movimentos?: Movimento[]
  novasCobrancas?: NovaCobranca[]
  cobrancasCanceladas?: AlteracaoDeCobranca[]
}

export interface RepositorioOrdens {
  listar(filtro: Recorte & { situacao: FiltroOrdem }): Promise<Listagem<ResumoOrdem>>
  buscar(id: string): Promise<OrdemDetalhada | undefined>
  contarEmAndamento(): Promise<number>
  /** O número da ordem é definido na gravação. */
  inserir(ordem: Omit<Ordem, 'numero'>, auditoria: RegistroAuditoria): Promise<void>
  /** Recusa se a ordem mudou desde que foi lida. */
  alterar(ordem: Ordem, efeitos: Efeitos, auditoria: RegistroAuditoria): Promise<void>
}

export interface RepositorioVendas {
  listar(recorte: Recorte): Promise<Listagem<ResumoVenda>>
  buscar(id: string): Promise<VendaDetalhada | undefined>
  proximoNumero(): Promise<number>
  /** Recusa um número que acabou de ser usado. */
  inserir(venda: Venda, efeitos: Efeitos, auditoria: RegistroAuditoria): Promise<void>
  /** Recusa se a venda mudou desde que foi lida. */
  alterar(venda: Venda, efeitos: Efeitos, auditoria: RegistroAuditoria): Promise<void>
}

export type MensagemDeEmail = { para: string; assunto: string; texto: string }
export interface Carteiro {
  enviar(mensagem: MensagemDeEmail): Promise<void>
}

export type GeradorDeId = () => string
/** Data de hoje, "AAAA-MM-DD". */
export type Relogio = () => string
