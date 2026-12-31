import { beforeEach, expect, test } from 'vitest'
import type { DadosProduto } from '../../shared/dominio/estoque'
import type { Impressora } from '../../shared/dominio/impressora'
import { EstoqueEmMemoria, idsEmSequencia, ImpressorasEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoEstoque } from './estoque'

const HOJE = '2026-05-15'
const tecnico = usuarioCom('tecnico')
const toner: DadosProduto = {
  nome: 'Toner 26A',
  categoria: 'toner',
  serveEm: 'HP M402',
  avisarEm: 2,
  observacoes: null,
  ativo: true,
}
const naData = { data: HOJE, observacao: null }

let repositorio: EstoqueEmMemoria
let casos: CasosDeUsoEstoque
let id: string
beforeEach(async () => {
  repositorio = new EstoqueEmMemoria()
  const impressoras = new ImpressorasEmMemoria([{ id: 'i1', status: 'locada' } as Impressora])
  casos = new CasosDeUsoEstoque(repositorio, impressoras, idsEmSequencia(), () => HOJE)
  id = (await casos.cadastrar(tecnico, toner)).id
})
const comprar = (quantidade: number, custoCentavos = 10_000) =>
  casos.comprar(tecnico, id, { quantidade, custoCentavos, ...naData })
const retirar = (quantidade: number, impressoraId: string | null = null, manutencaoId?: string) =>
  casos.retirar(tecnico, id, { quantidade, impressoraId, ...naData }, manutencaoId)

test('produto começa zerado, e editar não mexe em saldo nem custo', async () => {
  expect(await casos.buscar(tecnico, id)).toMatchObject({ saldo: 0, custoCentavos: 0 })
  await comprar(3)
  const editado = await casos.alterar(tecnico, id, { ...toner, nome: 'Toner CF226A' })
  expect(editado).toMatchObject({ nome: 'Toner CF226A', saldo: 3, custoCentavos: 10_000 })
})
test('saída guarda a impressora e o custo do momento', async () => {
  await comprar(2, 10_000)
  await comprar(2, 14_000)
  expect(await retirar(1, 'i1')).toMatchObject({ saldo: 3, custoCentavos: 12_000 })
  expect(repositorio.registrados.at(-1)).toMatchObject({
    tipo: 'saida',
    quantidade: -1,
    custoCentavos: 12_000,
    impressoraId: 'i1',
  })
  expect(repositorio.auditorias.at(-1)).toMatchObject({ acao: 'movimentar', entidade: 'produto' })
})
test('recusa saída maior que o saldo, impressora inexistente e data futura', async () => {
  await comprar(1)
  await expect(retirar(2)).rejects.toMatchObject({ message: 'Só há 1 em estoque', campo: 'quantidade' })
  await expect(retirar(1, 'x')).rejects.toMatchObject({ campo: 'impressoraId' })
  const amanha = { quantidade: 1, custoCentavos: 1, data: '2026-05-16', observacao: null }
  await expect(casos.comprar(tecnico, id, amanha)).rejects.toMatchObject({ campo: 'data' })
  expect(repositorio.registrados).toHaveLength(1)
})
test('contagem grava só a diferença', async () => {
  await comprar(5)
  const contar = (contado: number) => casos.contar(tecnico, id, { contado, ...naData })
  expect((await contar(3)).saldo).toBe(3)
  expect(repositorio.registrados.at(-1)).toMatchObject({ tipo: 'contagem', quantidade: -2 })
  await expect(contar(3)).rejects.toMatchObject({ campo: 'contado' })
})
test('devolver desfaz a saída; compra não se devolve e peça de chamado volta só por ele', async () => {
  await comprar(3)
  const [compra] = repositorio.registrados
  await retirar(2)
  const saida = repositorio.registrados.at(-1)!
  expect(await casos.devolver(tecnico, saida.id)).toMatchObject({ saldo: 3 })
  expect(repositorio.registrados.at(-1)).toMatchObject({ tipo: 'devolucao', devolucaoDe: saida.id })
  await expect(casos.devolver(tecnico, compra!.id)).rejects.toMatchObject({ tipo: 'nao-encontrado' })
  await retirar(1, null, 'm1')
  const doChamado = repositorio.registrados.at(-1)!
  await expect(casos.devolver(tecnico, doChamado.id)).rejects.toMatchObject({ tipo: 'conflito' })
  expect(await casos.devolver(tecnico, doChamado.id, 'm1')).toMatchObject({ saldo: 3 })
})
test('lista, histórico e produto inexistente', async () => {
  await comprar(1)
  const lista = await casos.listar(tecnico, { situacao: 'acabando', busca: 'toner', pagina: 2 })
  expect(lista).toMatchObject({ total: 1, pagina: 2 })
  expect(repositorio.filtros).toMatchObject([{ situacao: 'acabando', busca: 'toner', pular: 50 }])
  expect((await casos.movimentos(tecnico, id, 1)).total).toBe(1)
  await expect(casos.movimentos(tecnico, 'x', 1)).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
