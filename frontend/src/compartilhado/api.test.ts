import { afterEach, expect, test, vi } from 'vitest'
import { api } from './api'

afterEach(() => vi.unstubAllGlobals())
const responder = (r: () => Response | Promise<Response>) => vi.stubGlobal('fetch', async () => r())

test('devolve os dados', async () => {
  responder(() => Response.json({ ok: 1 }))
  expect(await api('/x')).toEqual({ ok: 1 })
})
test('repassa a mensagem e o campo do erro', async () => {
  responder(() => Response.json({ erro: 'CNPJ inválido', campo: 'documento' }, { status: 400 }))
  await expect(api('/x')).rejects.toMatchObject({ message: 'CNPJ inválido', campo: 'documento', status: 400 })
})
test('explica sessão expirada, falta de conexão e resposta estranha', async () => {
  responder(() => ({ type: 'opaqueredirect' }) as Response)
  await expect(api('/x')).rejects.toThrow('sessão expirou')
  responder(() => Promise.reject(new TypeError()))
  await expect(api('/x')).rejects.toThrow('Sem conexão')
  responder(() => new Response('<html>', { status: 502 }))
  await expect(api('/x')).rejects.toThrow('Erro 502')
})
