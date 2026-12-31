import { expect, test } from 'vitest'
import { CobrancasEmMemoria, ContasEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoPainel } from './painel'

test('junta os números, e só mostra valores a quem pode ver finanças', async () => {
  const contagem = { disponivel: 1, locada: 2, manutencao: 0, baixada: 0 }
  const painel = new CasosDeUsoPainel(
    { contarAtivos: async () => 7 },
    { contarPorStatus: async () => contagem },
    new CobrancasEmMemoria(),
    new ContasEmMemoria(),
    { contarAbertas: async () => 8 },
    { contarAcabando: async () => 9 },
    () => '2026-05-10',
  )
  expect(await painel.resumir(usuarioCom('financeiro'))).toEqual({
    clientesAtivos: 7,
    impressoras: contagem,
    manutencoesAbertas: 8,
    produtosAcabando: 9,
    financeiro: { aReceberCentavos: 1, atrasadoCentavos: 2, recebidoCentavos: 3 },
    despesas: { aPagarCentavos: 4, atrasadoCentavos: 5, pagoCentavos: 6 },
  })
  const doTecnico = await painel.resumir(usuarioCom('tecnico'))
  expect([doTecnico.financeiro, doTecnico.despesas]).toEqual([undefined, undefined])
})
