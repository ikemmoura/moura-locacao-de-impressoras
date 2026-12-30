import { and, asc, count, eq, sql, type SQL } from 'drizzle-orm'
import type { Cliente, IdentificacaoCliente } from '../../../shared/dominio/cliente'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { Recorte, RegistroAuditoria, RepositorioClientes } from '../../aplicacao/portas'
import { agora, type Banco } from './banco'
import { filtroDeBusca, textoDeBusca } from './busca'
import { clienteContatos, clienteEnderecos, clientes } from './tabelas'

const DOCUMENTO_REPETIDO = new ErroAplicacao(
  'conflito',
  'Já existe um cliente com este CPF/CNPJ',
  'documento',
)

const buscaDe = (c: Cliente) =>
  textoDeBusca(c.nome, c.nomeFantasia, c.documento, c.email, c.telefone, c.telefone?.replace(/\D/g, ''))

const colunasCliente = {
  id: clientes.id,
  tipo: clientes.tipo,
  nome: clientes.nome,
  nomeFantasia: clientes.nomeFantasia,
  documento: clientes.documento,
  inscricaoEstadual: clientes.inscricaoEstadual,
  email: clientes.email,
  telefone: clientes.telefone,
  observacoes: clientes.observacoes,
  ativo: clientes.ativo,
}

export class RepositorioClientesD1 implements RepositorioClientes {
  constructor(private readonly banco: Banco) {}

  async listar(filtro: Recorte & { ativo?: boolean }) {
    const db = this.banco.consultas
    const onde = and(
      filtroDeBusca(clientes.busca, filtro.busca),
      filtro.ativo === undefined ? undefined : eq(clientes.ativo, filtro.ativo),
    )
    const [itens, totais] = await db.batch([
      db
        .select(colunasCliente)
        .from(clientes)
        .where(onde)
        .orderBy(sql`${clientes.nome} COLLATE NOCASE`, clientes.id)
        .limit(filtro.limite)
        .offset(filtro.pular),
      db.select({ total: count() }).from(clientes).where(onde),
    ])
    return { itens, total: totais[0]!.total }
  }

  async buscar(id: string): Promise<Cliente | undefined> {
    const db = this.banco.consultas
    const [encontrados, contatos, enderecos] = await db.batch([
      db.select(colunasCliente).from(clientes).where(eq(clientes.id, id)),
      db
        .select()
        .from(clienteContatos)
        .where(eq(clienteContatos.clienteId, id))
        .orderBy(asc(clienteContatos.nome)),
      db
        .select()
        .from(clienteEnderecos)
        .where(eq(clienteEnderecos.clienteId, id))
        .orderBy(asc(clienteEnderecos.descricao)),
    ])
    const cliente = encontrados[0]
    if (!cliente) return undefined
    return { ...cliente, contatos: contatos.map(semClienteId), enderecos: enderecos.map(semClienteId) }
  }

  identificacoes(): Promise<IdentificacaoCliente[]> {
    return this.banco.consultas
      .select({ nome: clientes.nome, documento: clientes.documento })
      .from(clientes)
      .all()
  }

  async contarAtivos() {
    const linha = await this.banco.consultas
      .select({ total: count() })
      .from(clientes)
      .where(eq(clientes.ativo, true))
      .get()
    return linha!.total
  }

  async inserir(lista: Cliente[], auditoria: RegistroAuditoria) {
    await this.banco.gravar(
      [inserirClientes(lista), ...sincronizarFilhos(lista)],
      auditoria,
      DOCUMENTO_REPETIDO,
    )
  }

  async alterar(cliente: Cliente, auditoria: RegistroAuditoria) {
    const { id, contatos: _contatos, enderecos: _enderecos, ...campos } = cliente
    const atualizar = this.banco.consultas
      .update(clientes)
      .set({ ...campos, busca: buscaDe(cliente), atualizadoEm: agora() })
      .where(eq(clientes.id, id))
    await this.banco.gravar([atualizar, ...sincronizarFilhos([cliente])], auditoria, DOCUMENTO_REPETIDO)
  }
}

function semClienteId<T extends { clienteId: string }>({ clienteId: _, ...resto }: T) {
  return resto
}

// As listas vão como um único parâmetro JSON porque o D1 limita parâmetros e consultas por requisição.

function inserirClientes(lista: Cliente[]): SQL {
  const linhas = JSON.stringify(lista.map((c) => ({ ...c, ativo: Number(c.ativo), busca: buscaDe(c) })))
  return sql`
    INSERT INTO clientes
      (id, tipo, nome, nome_fantasia, documento, inscricao_estadual, email, telefone, observacoes, ativo, busca)
    SELECT value->>'id', value->>'tipo', value->>'nome', value->>'nomeFantasia', value->>'documento',
      value->>'inscricaoEstadual', value->>'email', value->>'telefone', value->>'observacoes',
      value->>'ativo', value->>'busca'
    FROM json_each(${linhas})`
}

/** Remove os filhos que saíram da lista e grava os demais, preservando seus ids. */
function sincronizarFilhos(lista: Cliente[]): SQL[] {
  const ids = JSON.stringify(lista.map((c) => c.id))
  const contatos = JSON.stringify(lista.flatMap((c) => c.contatos.map((x) => ({ ...x, clienteId: c.id }))))
  const enderecos = JSON.stringify(lista.flatMap((c) => c.enderecos.map((x) => ({ ...x, clienteId: c.id }))))
  return [
    sql`DELETE FROM cliente_contatos
      WHERE cliente_id IN (SELECT value FROM json_each(${ids}))
        AND id NOT IN (SELECT value->>'id' FROM json_each(${contatos}))`,
    sql`DELETE FROM cliente_enderecos
      WHERE cliente_id IN (SELECT value FROM json_each(${ids}))
        AND id NOT IN (SELECT value->>'id' FROM json_each(${enderecos}))`,
    sql`INSERT INTO cliente_contatos (id, cliente_id, nome, cargo, telefone, email)
      SELECT value->>'id', value->>'clienteId', value->>'nome', value->>'cargo', value->>'telefone', value->>'email'
      FROM json_each(${contatos}) WHERE true
      ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, cargo = excluded.cargo,
        telefone = excluded.telefone, email = excluded.email`,
    sql`INSERT INTO cliente_enderecos
        (id, cliente_id, descricao, cep, logradouro, numero, complemento, bairro, cidade, uf)
      SELECT value->>'id', value->>'clienteId', value->>'descricao', value->>'cep', value->>'logradouro',
        value->>'numero', value->>'complemento', value->>'bairro', value->>'cidade', value->>'uf'
      FROM json_each(${enderecos}) WHERE true
      ON CONFLICT (id) DO UPDATE SET descricao = excluded.descricao, cep = excluded.cep,
        logradouro = excluded.logradouro, numero = excluded.numero, complemento = excluded.complemento,
        bairro = excluded.bairro, cidade = excluded.cidade, uf = excluded.uf`,
  ]
}
