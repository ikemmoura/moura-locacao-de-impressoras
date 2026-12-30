import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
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

export const logAuditoria = sqliteTable(
  'log_auditoria',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    usuarioId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id),
    acao: text().notNull(),
    entidade: text().notNull(),
    entidadeId: text('entidade_id'),
    dados: text({ mode: 'json' }),
    criadoEm: criadoEm(),
  },
  (t) => [index('log_auditoria_entidade').on(t.entidade, t.entidadeId)],
)
