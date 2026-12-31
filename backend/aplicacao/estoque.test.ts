import { beforeEach, expect, test } from 'vitest'
import { EstoqueEmMemoria, idsEmSequencia, usuarioCom } from './dubles'
import { CasosDeUsoEstoque } from './estoque'

const HOJE = '2026-05-15'
const funcionario = usuarioCom('funcionario')
const toner = { nome: 'Toner 26A', avisarEm: 2, precoCentavos: 9000 }

let repositorio: EstoqueEmMemoria
let casos: CasosDeUsoEstoque
let id: string
beforeEach(async () => {
  repositorio = new EstoqueEmMemoria()
  casos = new CasosDeUsoEstoque(repositorio, idsEmSequencia(), () => HOJE)
  id = (await casos.cadastrar(funcionario, { ...toner, saldo: 3 })).id
})
const mover = (tipo: 'entrada' | 'saida', quantidade: number) =>
  casos.movimentar(funcionario, id, { tipo, quantidade })

test('cadastra já com a quantidade que existe, ou zerado', async () => {
  expect(repositorio.registrados).toMatchObject([
    { produtoId: id, tipo: 'contagem', quantidade: 3, data: HOJE },
  ])
  expect(
    await casos.cadastrar(funcionario, { nome: 'Papel', avisarEm: 0, precoCentavos: null }),
  ).toMatchObject({
    saldo: 0,
  })
  expect(repositorio.registrados).toHaveLength(1)
})
test('entrou e saiu mudam a quantidade, com auditoria', async () => {
  expect((await mover('entrada', 5)).saldo).toBe(8)
  expect((await mover('saida', 2)).saldo).toBe(6)
  expect(repositorio.itens[0]!.saldo).toBe(6)
  expect((await casos.ultimosMovimentos(funcionario, id)).map((m) => m.quantidade)).toEqual([-2, 5, 3])
  expect(repositorio.auditorias.at(-1)).toMatchObject({ acao: 'movimentar', entidade: 'produto' })
})
test('não deixa sair mais do que há', async () => {
  await expect(mover('saida', 4)).rejects.toMatchObject({
    message: 'Só há 3 em estoque',
    campo: 'quantidade',
  })
  expect(repositorio.itens[0]!.saldo).toBe(3)
})
test('editar corrige a quantidade só quando ela é informada', async () => {
  expect(
    await casos.alterar(funcionario, id, { nome: 'Toner CF226A', avisarEm: 1, precoCentavos: null }),
  ).toMatchObject({
    nome: 'Toner CF226A',
    saldo: 3,
  })
  expect(repositorio.registrados).toHaveLength(1)
  expect((await casos.alterar(funcionario, id, { ...toner, saldo: 1 })).saldo).toBe(1)
  expect(repositorio.registrados.at(-1)).toMatchObject({ tipo: 'contagem', quantidade: -2 })
})
test('exclui o produto, deixando o registro na auditoria', async () => {
  await casos.excluir(funcionario, id)
  expect(repositorio.itens).toEqual([])
  expect(repositorio.auditorias.at(-1)).toMatchObject({ acao: 'excluir', dados: { nome: 'Toner 26A' } })
  await expect(casos.excluir(funcionario, id)).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
test('lista com busca, filtro e página', async () => {
  const lista = await casos.listar(funcionario, { soAcabando: true, busca: 'toner', pagina: 2 })
  expect(lista).toMatchObject({ total: 1, pagina: 2 })
  expect(repositorio.filtros).toMatchObject([{ soAcabando: true, busca: 'toner', pular: 50 }])
})
