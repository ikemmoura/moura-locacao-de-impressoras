import { and, eq, ne, sql, type SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { ClienteDoDocumento } from '../../../shared/dominio/cliente'
import type { CobrancaDoDocumento } from '../../../shared/dominio/cobranca'
import type { Efeitos } from '../../aplicacao/portas'
import type { Banco, Gravacao } from './banco'
import { alterarCobranca, inserirCobrancas, paraCobranca } from './repositorio-cobrancas'
import { aplicarMovimentos } from './repositorio-estoque'
import { clienteEnderecos, clientes, cobrancas } from './tabelas'

// O que é igual em ordens de serviço e vendas: cliente, cobrança, efeitos e controle de versão.

type Referencia = { clienteId: string | null; cobrancaDe: SQLiteColumn; id: string }

/** O cliente, com endereços, e a cobrança que está valendo. */
export async function buscarVinculos(
  banco: Banco,
  { clienteId, cobrancaDe, id }: Referencia,
): Promise<{ cliente: ClienteDoDocumento | null; cobranca: CobrancaDoDocumento | null }> {
  const db = banco.consultas
  const [donos, enderecos, cobradas] = await db.batch([
    db
      .select()
      .from(clientes)
      .where(sql`${clientes.id} = ${clienteId}`),
    db
      .select()
      .from(clienteEnderecos)
      .where(sql`${clienteEnderecos.clienteId} = ${clienteId}`),
    db
      .select()
      .from(cobrancas)
      .where(and(eq(cobrancaDe, id), ne(cobrancas.status, 'cancelada'))),
  ])
  const dono = donos[0]
  return {
    cliente: dono
      ? {
          nome: dono.nome,
          documento: dono.documento,
          telefone: dono.telefone,
          enderecos: enderecos.map(({ clienteId: _, ...e }) => e),
        }
      : null,
    cobranca: cobradas[0] ? paraCobranca(cobradas[0]) : null,
  }
}

export function gravarEfeitos(
  banco: Banco,
  { movimentos = [], novaCobranca, cobrancaCancelada }: Efeitos,
): Gravacao[] {
  return [
    ...aplicarMovimentos(movimentos),
    ...(novaCobranca ? [inserirCobrancas([novaCobranca])] : []),
    ...(cobrancaCancelada ? alterarCobranca(banco, cobrancaCancelada) : []),
  ]
}

/** Gravar sobre uma versão antiga deixaria zero, que o banco recusa. */
export const proximaVersao = (coluna: SQLiteColumn, lida: number): SQL =>
  sql`iif(${coluna} = ${lida}, ${coluna} + 1, 0)`
