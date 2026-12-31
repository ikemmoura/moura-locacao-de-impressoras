import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { type ItemCobranca } from '../../../shared/dominio/cobranca'
import { FORMAS_PAGAMENTO, STATUS_PAGAMENTO } from '../../../shared/dominio/pagamento'
import { MODALIDADES } from '../../../shared/dominio/contrato'
import { CATEGORIAS_DESPESA } from '../../../shared/dominio/despesa'
import { CATEGORIAS_PRODUTO, TIPOS_MOVIMENTO } from '../../../shared/dominio/estoque'
import { STATUS_IMPRESSORA } from '../../../shared/dominio/impressora'
import { STATUS_MANUTENCAO } from '../../../shared/dominio/manutencao'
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
  colorida: integer({ mode: 'boolean' }).notNull(),
  /** Todas que já entraram, inclusive as baixadas. A quantidade atual desconta as baixadas. */
  adquiridas: integer().notNull(),
  observacoes: text(),
  criadoEm: criadoEm(),
})

export const impressoras = sqliteTable(
  'impressoras',
  {
    id: id(),
    numeroSerie: text('numero_serie').notNull().unique(),
    patrimonio: text(),
    /** Sempre preenchido. No banco a coluna aceita nulo porque o SQLite não a cria já obrigatória. */
    modeloId: text('modelo_id')
      .notNull()
      .references(() => modelos.id),
    status: text({ enum: STATUS_IMPRESSORA }).notNull().default('disponivel'),
    dataCompra: text('data_compra'),
    valorCompraCentavos: integer('valor_compra_centavos'),
    observacoes: text(),
    busca: text().notNull(),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index('impressoras_status').on(t.status), index('impressoras_modelo').on(t.modeloId)],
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
    /** Preenchidos só na modalidade "paginas". Preços em centésimos de centavo. */
    franquiaPb: integer('franquia_pb'),
    franquiaCor: integer('franquia_cor'),
    precoPb: integer('preco_pb'),
    precoCor: integer('preco_cor'),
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
    index('cobrancas_contrato').on(t.contratoId, t.competencia),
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
    /** Nome normalizado: impede cadastrar "Toner X" e "toner x". */
    chave: text().notNull().unique(),
    categoria: text({ enum: CATEGORIAS_PRODUTO }).notNull(),
    serveEm: text('serve_em'),
    avisarEm: integer('avisar_em').notNull(),
    saldo: integer().notNull(),
    custoCentavos: integer('custo_centavos').notNull(),
    observacoes: text(),
    ativo: integer({ mode: 'boolean' }).notNull(),
    busca: text().notNull(),
    criadoEm: criadoEm(),
  },
  () => [check('produtos_saldo', sql`saldo >= 0`)],
)

export const manutencoes = sqliteTable(
  'manutencoes',
  {
    id: id(),
    numero: integer().notNull().unique(),
    impressoraId: text('impressora_id')
      .notNull()
      .references(() => impressoras.id),
    instalacaoId: text('instalacao_id').references(() => contratoImpressoras.id),
    problema: text().notNull(),
    abertaEm: text('aberta_em').notNull(),
    status: text({ enum: STATUS_MANUTENCAO }).notNull(),
    concluidaEm: text('concluida_em'),
    solucao: text(),
    custoServicoCentavos: integer('custo_servico_centavos'),
    motivoCancelamento: text('motivo_cancelamento'),
    criadoEm: criadoEm(),
  },
  (t) => [
    index('manutencoes_impressora').on(t.impressoraId),
    // Um chamado aberto por impressora.
    uniqueIndex('manutencoes_aberta')
      .on(t.impressoraId)
      .where(sql`status = 'aberta'`),
  ],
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
    custoCentavos: integer('custo_centavos').notNull(),
    data: text().notNull(),
    impressoraId: text('impressora_id').references(() => impressoras.id),
    manutencaoId: text('manutencao_id').references(() => manutencoes.id),
    /** Uma saída só pode ser devolvida uma vez. */
    devolucaoDe: text('devolucao_de').unique(),
    observacao: text(),
  },
  (t) => [
    index('movimentos_estoque_produto').on(t.produtoId, t.data),
    index('movimentos_estoque_ordem').on(t.ordem),
    index('movimentos_estoque_impressora').on(t.impressoraId),
    index('movimentos_estoque_manutencao').on(t.manutencaoId),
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
