import { expect, test } from 'vitest'
import { hojeNoBrasil } from '../../shared/dominio/data'
import { chamar, db } from './preparo'

const produto = async (parte: object = {}) => {
  const r = await chamar('POST', '/estoque', { nome: 'Toner 26A (HP M402)', saldo: 3, ...parte })
  expect(r.corpo.erro).toBeUndefined()
  return r.corpo
}
const mover = (id: string, tipo: string, quantidade: number) =>
  chamar('POST', `/estoque/${id}/movimentos`, { tipo, quantidade })
const saldo = async () => (await chamar('GET', '/estoque')).corpo.itens[0].saldo

test('entrou, saiu, correção, movimentos e filtros', async () => {
  const { id } = await produto({ avisarEm: 2 })
  expect((await chamar('GET', '/estoque?situacao=acabando')).corpo.total).toBe(0)
  expect((await mover(id, 'entrada', 5)).corpo.saldo).toBe(8)
  expect((await mover(id, 'saida', 1)).corpo.saldo).toBe(7)
  const corrigido = { nome: 'Toner 26A (HP M402)', avisarEm: 2, saldo: 2 }
  expect((await chamar('PUT', `/estoque/${id}`, corrigido)).corpo.saldo).toBe(2)
  expect(await saldo()).toBe(2)
  const movimentos = (await chamar('GET', `/estoque/${id}/movimentos`)).corpo
  expect(movimentos.map((m: any) => m.quantidade)).toEqual([-5, -1, 5, 3])
  expect(movimentos[0]).toEqual({
    id: movimentos[0].id,
    produtoId: id,
    tipo: 'contagem',
    quantidade: -5,
    data: hojeNoBrasil(),
    origem: null,
  })
  expect((await chamar('GET', '/estoque?situacao=acabando&q=m402')).corpo.total).toBe(1)
  expect((await chamar('GET', '/painel')).corpo.produtosAcabando).toBe(1)
})

test('nome único e saldo que nunca fica negativo, nem com saídas simultâneas', async () => {
  const { id } = await produto({ saldo: 1 })
  expect((await chamar('POST', '/estoque', { nome: 'TONER 26a (hp m402)' })).status).toBe(409)
  const respostas = await Promise.all([1, 2, 3].map(() => mover(id, 'saida', 1)))
  expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409])
  await expect(db.prepare('UPDATE produtos SET saldo = -1').run()).rejects.toThrow(/CHECK/)
  const soma = await db.prepare('SELECT sum(quantidade) n FROM movimentos_estoque').first()
  expect([soma.n, await saldo()]).toEqual([0, 0])
})

test('excluir apaga o produto e os movimentos, e libera o nome', async () => {
  const { id } = await produto()
  expect((await chamar('POST', `/estoque/${id}/exclusao`, {})).status).toBe(200)
  expect((await mover(id, 'entrada', 1)).status).toBe(404)
  expect((await db.prepare('SELECT count(*) n FROM movimentos_estoque').first()).n).toBe(0)
  await produto()
})
