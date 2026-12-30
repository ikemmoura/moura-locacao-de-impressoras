import { beforeEach, expect, test } from 'vitest'
import { contaDaDespesa, type DespesaFixa } from '../../shared/dominio/despesa'
import {
  ContasEmMemoria,
  DespesasFixasEmMemoria,
  idsEmSequencia,
  usuarioCom,
  UsuariosEmMemoria,
} from './dubles'
import type { MensagemDeEmail } from './portas'
import { RotinaDiaria } from './rotina-diaria'

const luz: DespesaFixa = {
  id: 'luz',
  descricao: 'Luz',
  categoria: 'energia',
  fornecedor: null,
  valorCentavos: 30_000,
  valorVaria: true,
  diaVencimento: 20,
  inicio: '2026-01',
  fim: null,
  ativa: true,
  observacoes: null,
}
let contas: ContasEmMemoria
let despesas: DespesasFixasEmMemoria
let enviados: MensagemDeEmail[]
let recusado: string | undefined
beforeEach(() => {
  contas = new ContasEmMemoria()
  despesas = new DespesasFixasEmMemoria(contas)
  despesas.itens = [luz]
  enviados = []
  recusado = undefined
})
const carteiro = {
  enviar: async (m: MensagemDeEmail) => {
    if (m.para === recusado) throw new Error('recusado')
    enviados.push(m)
  },
}
const usuarios = new UsuariosEmMemoria([
  usuarioCom('admin'),
  usuarioCom('financeiro'),
  usuarioCom('tecnico'),
  { ...usuarioCom('admin'), id: 'ex', email: 'ex@x.com', ativo: false },
])
const executar = (hoje: string, comEmail = true) =>
  new RotinaDiaria(
    despesas,
    contas,
    usuarios,
    comEmail ? carteiro : undefined,
    idsEmSequencia(),
    () => hoje,
  ).executar()

test('lança o que falta e pode repetir sem duplicar', async () => {
  await executar('2026-05-01')
  await executar('2026-05-01')
  expect(contas.itens.map((c) => c.competencia)).toEqual(['2026-05', '2026-06'])
  expect(contas.auditorias).toHaveLength(1)
  expect(contas.auditorias[0]!.usuarioId).toBeNull()
})
test('não relança um mês cancelado', async () => {
  contas.itens = [
    { ...contaDaDespesa(luz, '2026-05', 'c'), status: 'cancelada', motivoCancelamento: 'Isento' },
  ]
  await executar('2026-05-01')
  expect(contas.itens.map((c) => [c.competencia, c.status])).toEqual([
    ['2026-05', 'cancelada'],
    ['2026-06', 'aberta'],
  ])
})
test('avisa quem cuida das despesas, só nos dias combinados', async () => {
  await executar('2026-05-12')
  expect(enviados).toEqual([])
  await executar('2026-05-13')
  expect(enviados.map((e) => e.para)).toEqual(['admin@x.com', 'financeiro@x.com'])
  expect(enviados[0]!.assunto).toBe('Moura: 1 conta perto do vencimento')
  enviados = []
  await executar('2026-05-21')
  expect(enviados[0]!.assunto).toBe('Moura: 1 conta atrasada')
})
test('sem e-mail configurado, ainda lança as contas', async () => {
  await executar('2026-05-20', false)
  expect(contas.itens).toHaveLength(2)
  expect(enviados).toEqual([])
})
test('um endereço recusado não impede os demais, e a falha aparece', async () => {
  recusado = 'admin@x.com'
  await expect(executar('2026-05-20')).rejects.toThrow('1 aviso(s)')
  expect(enviados.map((e) => e.para)).toEqual(['financeiro@x.com'])
})
