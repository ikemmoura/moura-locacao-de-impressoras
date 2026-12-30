import { expect, test } from 'vitest'
import { CasosDeUsoPainel } from './painel'

test('junta os números de clientes e impressoras', async () => {
  const contagem = { disponivel: 1, locada: 2, manutencao: 0, baixada: 0 }
  const painel = new CasosDeUsoPainel(
    { contarAtivos: async () => 7 },
    { contarPorStatus: async () => contagem },
  )
  expect(await painel.resumir()).toEqual({ clientesAtivos: 7, impressoras: contagem })
})
