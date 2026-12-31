import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { type ItemCobranca } from '../../../shared/dominio/cobranca'
import { FORMAS_PAGAMENTO, STATUS_PAGAMENTO } from '../../../shared/dominio/pagamento'
import { MODALIDADES } from '../../../shared/dominio/contrato'
import { CATEGORIAS_DESPESA } from '../../../shared/dominio/despesa'
import { STATUS_IMPRESSORA } from '../../../shared/dominio/impressora'
import { PAPEIS } from '../../../shared/dominio/usuario'

const id = () => text().primaryKey()
const criadoEm = () =>
  text('criado_em')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ','now'))`)
const atualizadoEm = () =>
  text('atualizado_em')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%SZ','now'))`)

export const usuarios = sqliteTable('usuarios', {
  id: id(),
  email: text().notNull().unique(),
  nome: text().notNull(),
  papel: text({ enum: PAPEIS }).notNull(),
  ativo: integer({ mode: 'boolean' }).notNull().default(true),
  criadoEm: criadoEm(),
})

export const clientes = sqliteTable(
  'clientes',
  {
    id: id(),
    tipo: text({ enum: ['PF', 'PJ'] }).notNull(),
    nome: text().notNull(),
    nomeFantasia: text('nome_fantasia'),
    documento: text().unique(),
    inscricaoEstadual: text('inscricao_estadual'),
    email: text(),
    telefone: text(),
    observacoes: text(),
    ativo: integer({ mode: 'boolean' }).notNull().default(true),
    /** Texto normalizado (sem acento) para a busca. */
    busca: text().notNull(),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index('clientes_nome').on(t.nome)],
)

export const clienteContatos = sqliteTable(
  'cliente_contatos',
  {
    id: id(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    nome: text().notNull(),
    cargo: text(),
    telefone: text(),
    email: text(),
  },
  (t) => [index('cliente_contatos_cliente').on(t.clienteId)],
)

export const clienteEnderecos = sqliteTable(
  'cliente_enderecos',
  {
    id: id(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    descricao: text().notNull(),
    cep: text(),
    logradouro: text().notNull(),
    numero: text(),
    complemento: text(),
    bairro: text(),
    cidade: text(),
    uf: text(),
  },
  (t) => [index('cliente_enderecos_cliente').on(t.clienteId)],
)

export const impressoras = sqliteTable(
  'impressoras',
  {
    id: id(),
    numeroSerie: text('numero_serie').notNull().unique(),
    patrimonio: text(),
    marca: text().notNull(),
    modelo: text().notNull(),
    colorida: integer({ mode: 'boolean' }).notNull().default(false),
    status: text({ enum: STATUS_IMPRESSORA }).notNull().default('disponivel'),
    /** Contadores no momento do cadastro. As leituras mensais terão tabela própria. */
    contadorPb: integer('contador_pb').notNull().default(0),
    contadorCor: integer('contador_cor').notNull().default(0),
    dataCompra: text('data_compra'),
    valorCompraCentavos: integer('valor_compra_centavos'),
    observacoes: text(),
    busca: text().notNull(),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index('impressoras_status').on(t.status)],
)

export const contratos = sqliteTable(
  'contratos',
  {
    id: id(),
    numero: integer().notNull().unique(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    modalidade: text({ enum: MODALIDADES }).notNull(),
    inicio: text().notNull(),
    vigenciaAte: text('vigencia_ate'),
    primeiraCompetencia: text('primeira_competencia').notNull(),
    diaVencimento: integer('dia_vencimento').notNull(),
    /** Preenchidos só na modalidade "paginas". Preços em centésimos de centavo. */
    valorMinimoCentavos: integer('valor_minimo_centavos'),
    franquiaPb: integer('franquia_pb'),
    franquiaCor: integer('franquia_cor'),
    precoPb: integer('preco_pb'),
    precoCor: integer('preco_cor'),
    ultimoReajuste: text('ultimo_reajuste'),
    encerradoEm: text('encerrado_em'),
    observacoes: text(),
    criadoEm: criadoEm(),
  },
  (t) => [index('contratos_cliente').on(t.clienteId)],
)

export const contratoImpressoras = sqliteTable(
  'contrato_impressoras',
  {
    id: id(),
    contratoId: text('contrato_id')
      .notNull()
      .references(() => contratos.id),
    impressoraId: text('impressora_id')
      .notNull()
      .references(() => impressoras.id),
    enderecoId: text('endereco_id').references(() => clienteEnderecos.id),
    valorMensalCentavos: integer('valor_mensal_centavos').notNull(),
    instaladaEm: text('instalada_em').notNull(),
    contadorInicialPb: integer('contador_inicial_pb').notNull(),
    contadorInicialCor: integer('contador_inicial_cor').notNull(),
    retiradaEm: text('retirada_em'),
    contadorFinalPb: integer('contador_final_pb'),
    contadorFinalCor: integer('contador_final_cor'),
    setor: text('setor'),
  },
  (t) => [
    index('contrato_impressoras_contrato').on(t.contratoId),
    index('contrato_impressoras_endereco').on(t.enderecoId),
    // Uma impressora só pode estar em um lugar por vez.
    uniqueIndex('contrato_impressoras_instalada')
      .on(t.impressoraId)
      .where(sql`retirada_em IS NULL`),
  ],
)

export const leituras = sqliteTable(
  'leituras',
  {
    id: id(),
    instalacaoId: text('instalacao_id')
      .notNull()
      .references(() => contratoImpressoras.id),
    competencia: text().notNull(),
    data: text().notNull(),
    contadorPb: integer('contador_pb').notNull(),
    contadorCor: integer('contador_cor').notNull(),
  },
  (t) => [uniqueIndex('leituras_instalacao_competencia').on(t.instalacaoId, t.competencia)],
)

export const cobrancas = sqliteTable(
  'cobrancas',
  {
    id: id(),
    contratoId: text('contrato_id')
      .notNull()
      .references(() => contratos.id),
    competencia: text().notNull(),
    vencimento: text().notNull(),
    totalCentavos: integer('total_centavos').notNull(),
    status: text({ enum: STATUS_PAGAMENTO }).notNull(),
    /** Itens como foram calculados. Nunca são consultados separadamente. */
    itens: text({ mode: 'json' }).$type<ItemCobranca[]>().notNull(),
    pagoEm: text('pago_em'),
    valorPagoCentavos: integer('valor_pago_centavos'),
    formaPagamento: text('forma_pagamento', { enum: FORMAS_PAGAMENTO }),
    motivoCancelamento: text('motivo_cancelamento'),
    criadoEm: criadoEm(),
  },
  (t) => [
    index('cobrancas_vencimento').on(t.status, t.vencimento),
    // Uma cobrança válida por contrato e mês; as canceladas ficam no histórico.
    uniqueIndex('cobrancas_contrato_competencia')
      .on(t.contratoId, t.competencia)
      .where(sql`status <> 'cancelada'`),
  ],
)

export const despesasFixas = sqliteTable('despesas_fixas', {
  id: id(),
  descricao: text().notNull(),
  categoria: text({ enum: CATEGORIAS_DESPESA }).notNull(),
  fornecedor: text(),
  valorCentavos: integer('valor_centavos').notNull(),
  valorVaria: integer('valor_varia', { mode: 'boolean' }).notNull(),
  diaVencimento: integer('dia_vencimento').notNull(),
  inicio: text().notNull(),
  fim: text(),
  ativa: integer({ mode: 'boolean' }).notNull(),
  observacoes: text(),
  criadoEm: criadoEm(),
})

/** Contas a pagar: avulsas ou lançadas a partir de uma despesa fixa. */
export const contas = sqliteTable(
  'contas',
  {
    id: id(),
    despesaFixaId: text('despesa_fixa_id').references(() => despesasFixas.id),
    competencia: text(),
    descricao: text().notNull(),
    categoria: text({ enum: CATEGORIAS_DESPESA }).notNull(),
    fornecedor: text(),
    valorCentavos: integer('valor_centavos').notNull(),
    vencimento: text().notNull(),
    observacoes: text(),
    ajustada: integer({ mode: 'boolean' }).notNull(),
    status: text({ enum: STATUS_PAGAMENTO }).notNull(),
    pagoEm: text('pago_em'),
    valorPagoCentavos: integer('valor_pago_centavos'),
    formaPagamento: text('forma_pagamento', { enum: FORMAS_PAGAMENTO }),
    motivoCancelamento: text('motivo_cancelamento'),
    busca: text().notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [
    index('contas_vencimento').on(t.status, t.vencimento),
    // Inclui as canceladas: a rotina diária não pode relançar um mês que alguém cancelou.
    uniqueIndex('contas_despesa_competencia').on(t.despesaFixaId, t.competencia),
  ],
)

export const logAuditoria = sqliteTable(
  'log_auditoria',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    /** Vazio quando foi a rotina diária. */
    usuarioId: text('usuario_id').references(() => usuarios.id),
    acao: text().notNull(),
    entidade: text().notNull(),
    entidadeId: text('entidade_id'),
    dados: text({ mode: 'json' }),
    criadoEm: criadoEm(),
  },
  (t) => [index('log_auditoria_entidade').on(t.entidade, t.entidadeId)],
)
