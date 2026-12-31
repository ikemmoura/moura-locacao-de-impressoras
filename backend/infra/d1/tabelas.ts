import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { type ItemCobranca } from '../../../shared/dominio/cobranca'
import { FORMAS_PAGAMENTO, STATUS_PAGAMENTO } from '../../../shared/dominio/pagamento'
import { CATEGORIAS_DESPESA } from '../../../shared/dominio/despesa'
import { TIPOS_MOVIMENTO } from '../../../shared/dominio/estoque'
import type { Item } from '../../../shared/dominio/item'
import { STATUS_ORDEM } from '../../../shared/dominio/ordem'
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

export const modelos = sqliteTable('modelos', {
  id: id(),
  marca: text().notNull(),
  modelo: text().notNull(),
  /** Marca e modelo normalizados: impede repetir e serve para a busca. */
  chave: text().notNull().unique(),
  quantidade: integer().notNull(),
  observacoes: text(),
  criadoEm: criadoEm(),
})

export const impressoras = sqliteTable(
  'impressoras',
  {
    id: id(),
    numeroSerie: text('numero_serie').notNull().unique(),
    /** Sempre preenchido. No banco a coluna aceita nulo porque o SQLite não a cria já obrigatória. */
    modeloId: text('modelo_id')
      .notNull()
      .references(() => modelos.id),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index('impressoras_modelo').on(t.modeloId)],
)

export const contratos = sqliteTable(
  'contratos',
  {
    id: id(),
    numero: integer().notNull().unique(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    inicio: text().notNull(),
    vigenciaAte: text('vigencia_ate'),
    primeiraCompetencia: text('primeira_competencia').notNull(),
    diaVencimento: integer('dia_vencimento').notNull(),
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
    valorMensalCentavos: integer('valor_mensal_centavos').notNull(),
    instaladaEm: text('instalada_em').notNull(),
    contadorInicial: integer('contador_inicial').notNull(),
    retiradaEm: text('retirada_em'),
    contadorFinal: integer('contador_final'),
    setor: text('setor'),
    /** Nulos em quem cobra valor fixo. Preço em centésimos de centavo. */
    franquia: integer('franquia'),
    preco: integer('preco'),
  },
  (t) => [
    index('contrato_impressoras_contrato').on(t.contratoId),
    // Uma impressora só pode estar em um contrato por vez.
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
    contador: integer().notNull(),
  },
  (t) => [uniqueIndex('leituras_instalacao_competencia').on(t.instalacaoId, t.competencia)],
)

export const ordens = sqliteTable(
  'ordens',
  {
    id: id(),
    numero: integer().notNull().unique(),
    clienteId: text('cliente_id')
      .notNull()
      .references(() => clientes.id),
    equipamento: text().notNull(),
    numeroSerie: text('numero_serie'),
    defeito: text().notNull(),
    observacoes: text(),
    servico: text(),
    /** Com o nome e o preço do dia. Nunca são consultadas separadamente. */
    pecas: text({ mode: 'json' }).$type<Item[]>().notNull(),
    maoDeObraCentavos: integer('mao_de_obra_centavos').notNull(),
    status: text({ enum: STATUS_ORDEM }).notNull(),
    abertaEm: text('aberta_em').notNull(),
    entregueEm: text('entregue_em'),
    /** Gravar sobre uma versão antiga deixaria zero, que o banco recusa. */
    versao: integer().notNull(),
    busca: text().notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [
    index('ordens_status').on(t.status),
    index('ordens_cliente').on(t.clienteId),
    check('ordens_versao', sql`versao > 0`),
  ],
)

export const vendas = sqliteTable(
  'vendas',
  {
    id: id(),
    numero: integer().notNull().unique(),
    /** Vazio na venda de balcão. */
    clienteId: text('cliente_id').references(() => clientes.id),
    /** Com o nome e o preço do dia. */
    itens: text({ mode: 'json' }).$type<Item[]>().notNull(),
    descontoCentavos: integer('desconto_centavos').notNull(),
    data: text().notNull(),
    canceladaEm: text('cancelada_em'),
    versao: integer().notNull(),
    /** Nomes dos produtos, normalizados. */
    busca: text().notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [index('vendas_cliente').on(t.clienteId), check('vendas_versao', sql`versao > 0`)],
)

/** De um contrato, de uma ordem de serviço ou de uma venda. */
export const cobrancas = sqliteTable(
  'cobrancas',
  {
    id: id(),
    contratoId: text('contrato_id').references(() => contratos.id),
    ordemId: text('ordem_id').references(() => ordens.id),
    vendaId: text('venda_id').references(() => vendas.id),
    competencia: text(),
    vencimento: text().notNull(),
    parcela: integer().notNull().default(1),
    parcelas: integer().notNull().default(1),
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
    index('cobrancas_contrato').on(t.contratoId, t.competencia),
    uniqueIndex('cobrancas_ordem')
      .on(t.ordemId, t.parcela)
      .where(sql`status <> 'cancelada'`),
    uniqueIndex('cobrancas_venda')
      .on(t.vendaId, t.parcela)
      .where(sql`status <> 'cancelada'`),
  ],
)

/** A chave impede cobrar a mesma impressora duas vezes no mês. Cancelar a cobrança apaga estas linhas. */
export const cobrancaImpressoras = sqliteTable(
  'cobranca_impressoras',
  {
    instalacaoId: text('instalacao_id')
      .notNull()
      .references(() => contratoImpressoras.id),
    competencia: text().notNull(),
    cobrancaId: text('cobranca_id')
      .notNull()
      .references(() => cobrancas.id),
  },
  (t) => [
    primaryKey({ columns: [t.instalacaoId, t.competencia] }),
    index('cobranca_impressoras_cobranca').on(t.cobrancaId),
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

export const produtos = sqliteTable(
  'produtos',
  {
    id: id(),
    nome: text().notNull(),
    /** Nome normalizado: serve para a busca e impede cadastrar "Toner X" e "toner x". */
    chave: text().notNull().unique(),
    avisarEm: integer('avisar_em').notNull(),
    precoCentavos: integer('preco_centavos'),
    saldo: integer().notNull(),
    criadoEm: criadoEm(),
  },
  () => [check('produtos_saldo', sql`saldo >= 0`)],
)

export const movimentosEstoque = sqliteTable(
  'movimentos_estoque',
  {
    id: id(),
    /** Desempata os movimentos do mesmo dia. */
    ordem: integer().notNull(),
    produtoId: text('produto_id')
      .notNull()
      .references(() => produtos.id),
    tipo: text({ enum: TIPOS_MOVIMENTO }).notNull(),
    quantidade: integer().notNull(),
    data: text().notNull(),
    origem: text(),
  },
  (t) => [
    index('movimentos_estoque_produto').on(t.produtoId, t.data),
    index('movimentos_estoque_ordem').on(t.ordem),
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
