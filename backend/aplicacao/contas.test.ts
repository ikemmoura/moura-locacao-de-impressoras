import { beforeEach, expect, test } from 'vitest'
import type { DadosConta } from '../../shared/dominio/despesa'
import { CasosDeUsoContas } from './contas'
import { ContasEmMemoria, idsEmSequencia, usuarioCom } from './dubles'

const ator = usuarioCom('financeiro')
const conserto: DadosConta = {
  descricao: 'Conserto do carro',
  categoria: 'veiculos',
  fornecedor: null,
  valorCentavos: 50_000,
  vencimento: '2026-05-20',
  observacoes: null,
}
const pagamento = { data: '2026-05-15', valorCentavos: 48_000, forma: 'pix' as const }
let repositorio: ContasEmMemoria
let contas: CasosDeUsoContas
beforeEach(() => {
  repositorio = new ContasEmMemoria()
  contas = new CasosDeUsoContas(repositorio, idsEmSequencia(), () => '2026-05-15')
})

test('ciclo: cadastrar, editar, pagar, reabrir, cancelar e reabrir', async () => {
  const { id } = await contas.cadastrar(ator, conserto)
  expect(await contas.alterar(ator, id, { ...conserto, valorCentavos: 48_000 })).toMatchObject({
    valorCentavos: 48_000,
    ajustada: true,
  })
  expect(await contas.pagar(ator, id, pagamento)).toMatchObject({ status: 'paga', pagamento })
  await expect(contas.alterar(ator, id, conserto)).rejects.toMatchObject({ tipo: 'conflito' })
  await expect(contas.cancelar(ator, id, 'x')).rejects.toMatchObject({ tipo: 'conflito' })
  expect(await contas.reabrir(ator, id)).toMatchObject({ status: 'aberta', pagamento: null })
  expect(await contas.cancelar(ator, id, 'Garantia')).toMatchObject({ motivoCancelamento: 'Garantia' })
  expect(await contas.reabrir(ator, id)).toMatchObject({ status: 'aberta', motivoCancelamento: null })
  await expect(contas.reabrir(ator, id)).rejects.toThrow('paga ou cancelada')
  expect(repositorio.auditorias.map((a) => a.acao)).toEqual([
    'criar',
    'alterar',
    'pagar',
    'reabrir',
    'cancelar',
    'reabrir',
  ])
})
test('pagamento não pode ter data futura', async () => {
  const { id } = await contas.cadastrar(ator, conserto)
  await expect(contas.pagar(ator, id, { ...pagamento, data: '2026-05-16' })).rejects.toMatchObject({
    campo: 'data',
  })
})
test('avisos: atrasadas e as que vencem em até 7 dias', async () => {
  for (const vencimento of ['2026-05-01', '2026-05-22', '2026-05-23'])
    await contas.cadastrar(ator, { ...conserto, vencimento })
  expect((await contas.avisos(ator)).map((c) => c.vencimento)).toEqual(['2026-05-01', '2026-05-22'])
})
test('listar informa a data de hoje, para achar as atrasadas', async () => {
  await contas.listar(ator, { situacao: 'atrasada', pagina: 1 })
  expect(repositorio.filtros[0]).toMatchObject({ situacao: 'atrasada', hoje: '2026-05-15' })
})
test('técnico não acessa, e conta inexistente falha', async () => {
  const tecnico = usuarioCom('tecnico')
  const negado = { tipo: 'sem-permissao' }
  await expect(contas.listar(tecnico, { situacao: 'todas', pagina: 1 })).rejects.toMatchObject(negado)
  await expect(contas.avisos(tecnico)).rejects.toMatchObject(negado)
  await expect(contas.cadastrar(tecnico, conserto)).rejects.toMatchObject(negado)
  await expect(contas.pagar(tecnico, 'x', pagamento)).rejects.toMatchObject(negado)
  await expect(contas.reabrir(ator, 'x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
