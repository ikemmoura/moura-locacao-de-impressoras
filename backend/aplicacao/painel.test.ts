import { expect, test } from 'vitest'
import { CobrancasEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoPainel } from './painel'

test('junta os números, e só mostra valores a quem pode ver cobranças', async () => {
  const contagem = { disponivel: 1, locada: 2, manutencao: 0, baixada: 0 }
  const painel = new CasosDeUsoPainel(
    { contarAtivos: async () => 7 },
    { contarPorStatus: async () => contagem },
    new CobrancasEmMemoria(),
    () => '2026-05-10',
  )
  expect(await painel.resumir(usuarioCom('financeiro'))).toEqual({
    clientesAtivos: 7,
    impressoras: contagem,
    financeiro: { aReceberCentavos: 1, atrasadoCentavos: 2, recebidoCentavos: 3 },
  })
  expect((await painel.resumir(usuarioCom('tecnico'))).financeiro).toBeUndefined()
})
