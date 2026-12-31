import { expect, test } from 'vitest'
import { CobrancasEmMemoria, ContasEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoPainel } from './painel'

test('junta os números, e só mostra valores a quem pode ver finanças', async () => {
  const impressoras = { disponiveis: 1, locadas: 2 }
  const painel = new CasosDeUsoPainel(
    { contarAtivos: async () => 7 },
    { totais: async () => impressoras },
    new CobrancasEmMemoria(),
    new ContasEmMemoria(),
    { contarAcabando: async () => 9 },
    { contarEmAndamento: async () => 8 },
    () => '2026-05-10',
  )
  expect(await painel.resumir(usuarioCom('financeiro'))).toEqual({
    clientesAtivos: 7,
    impressoras,
    produtosAcabando: 9,
    ordensEmAndamento: 8,
    financeiro: { aReceberCentavos: 1, atrasadoCentavos: 2, recebidoCentavos: 3 },
    despesas: { aPagarCentavos: 4, atrasadoCentavos: 5, pagoCentavos: 6 },
  })
  const doTecnico = await painel.resumir(usuarioCom('tecnico'))
  expect([doTecnico.financeiro, doTecnico.despesas]).toEqual([undefined, undefined])
})
