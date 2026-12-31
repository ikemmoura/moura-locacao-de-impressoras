import { and, eq, ne, sql, type SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { ClienteDoDocumento } from '../../../shared/dominio/cliente'
import type { CobrancaDoDocumento } from '../../../shared/dominio/cobranca'
import type { Efeitos } from '../../aplicacao/portas'
import type { Banco, Gravacao } from './banco'
import { alterarCobranca, inserirCobrancas, paraCobranca } from './repositorio-cobrancas'
import { aplicarMovimentos } from './repositorio-estoque'
import { clienteEnderecos, clientes, cobrancas } from './tabelas'

// O que é igual em ordens de serviço e vendas: cliente, cobranças, efeitos e controle de versão.

type Referencia = { clienteId: string | null; cobrancaDe: SQLiteColumn; id: string }

/** O cliente, com endereços, e as cobranças que estão valendo, por vencimento. */
export async function buscarVinculos(
  banco: Banco,
  { clienteId, cobrancaDe, id }: Referencia,
): Promise<{ cliente: ClienteDoDocumento | null; cobrancas: CobrancaDoDocumento[] }> {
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
      .where(and(eq(cobrancaDe, id), ne(cobrancas.status, 'cancelada')))
      .orderBy(cobrancas.vencimento),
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
    cobrancas: cobradas.map(paraCobranca),
  }
}

export function gravarEfeitos(
  banco: Banco,
  { movimentos = [], novasCobrancas = [], cobrancasCanceladas = [] }: Efeitos,
): Gravacao[] {
  return [
    ...aplicarMovimentos(movimentos),
    ...(novasCobrancas.length ? [inserirCobrancas(novasCobrancas)] : []),
    ...cobrancasCanceladas.flatMap((c) => alterarCobranca(banco, c)),
  ]
}

/** Gravar sobre uma versão antiga deixaria zero, que o banco recusa. */
export const proximaVersao = (coluna: SQLiteColumn, lida: number): SQL =>
  sql`iif(${coluna} = ${lida}, ${coluna} + 1, 0)`
