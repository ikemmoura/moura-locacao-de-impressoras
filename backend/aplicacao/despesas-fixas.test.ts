import { beforeEach, expect, test } from 'vitest'
import type { DadosDespesaFixa } from '../../shared/dominio/despesa'
import { CasosDeUsoDespesasFixas } from './despesas-fixas'
import { ContasEmMemoria, DespesasFixasEmMemoria, idsEmSequencia, usuarioCom } from './dubles'

const ator = usuarioCom('financeiro')
const aluguel: DadosDespesaFixa = {
  descricao: 'Aluguel',
  categoria: 'aluguel',
  fornecedor: null,
  valorCentavos: 200_000,
  valorVaria: false,
  diaVencimento: 20,
  inicio: '2026-05',
  fim: null,
  ativa: true,
  observacoes: null,
}
let hoje: string
let contas: ContasEmMemoria
let despesas: CasosDeUsoDespesasFixas
beforeEach(() => {
  hoje = '2026-05-15'
  contas = new ContasEmMemoria()
  despesas = new CasosDeUsoDespesasFixas(new DespesasFixasEmMemoria(contas), idsEmSequencia(), () => hoje)
})
const resumo = () =>
  contas.itens
    .toSorted((a, b) => a.competencia!.localeCompare(b.competencia!))
    .map((c) => [c.vencimento, c.valorCentavos, c.status])

test('cadastrar já lança o mês atual e o próximo', async () => {
  await despesas.cadastrar(ator, aluguel)
  expect(resumo()).toEqual([
    ['2026-05-20', 200_000, 'aberta'],
    ['2026-06-20', 200_000, 'aberta'],
  ])
})
test('respeita o primeiro mês e lança mesmo com o dia passado, se a pessoa pediu', async () => {
  await despesas.cadastrar(ator, { ...aluguel, inicio: '2026-07' })
  expect(contas.itens).toEqual([])
  await despesas.cadastrar(ator, { ...aluguel, diaVencimento: 1 })
  expect(resumo().map(([v]) => v)).toEqual(['2026-05-01', '2026-06-01'])
})
test('alterar o valor atualiza só o que ainda pode mudar', async () => {
  const { id } = await despesas.cadastrar(ator, aluguel)
  contas.itens = contas.itens.map((c) => (c.competencia === '2026-05' ? { ...c, status: 'paga' } : c))
  await despesas.alterar(ator, id, { ...aluguel, valorCentavos: 220_000, diaVencimento: 5 })
  expect(resumo()).toEqual([
    ['2026-05-20', 200_000, 'paga'],
    ['2026-06-05', 220_000, 'aberta'],
  ])
})
test('desativar cancela as contas a vencer, e reativar as recupera', async () => {
  const { id } = await despesas.cadastrar(ator, aluguel)
  await despesas.alterar(ator, id, { ...aluguel, ativa: false })
  expect(resumo().map(([, , s]) => s)).toEqual(['cancelada', 'cancelada'])
  await despesas.alterar(ator, id, aluguel)
  expect(resumo().map(([, , s]) => s)).toEqual(['aberta', 'aberta'])
})
test('reativar meses depois lança só o que ainda vai vencer', async () => {
  const { id } = await despesas.cadastrar(ator, { ...aluguel, ativa: false })
  hoje = '2026-08-21'
  await despesas.alterar(ator, id, aluguel)
  expect(resumo().map(([v]) => v)).toEqual(['2026-09-20'])
})
test('técnico não acessa, e despesa inexistente falha', async () => {
  const tecnico = usuarioCom('tecnico')
  await expect(despesas.listar(tecnico)).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(despesas.cadastrar(tecnico, aluguel)).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(despesas.alterar(tecnico, 'x', aluguel)).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(despesas.alterar(ator, 'x', aluguel)).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
