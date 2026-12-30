import { expect, test } from 'vitest'
import { criarCarteiro } from './cloudflare-email'

test('envia pelo serviço da Cloudflare com o remetente configurado', async () => {
  const enviados: unknown[] = []
  const servico = { send: async (m: unknown) => (enviados.push(m), { messageId: '1' }) } as SendEmail
  await criarCarteiro(servico, 'avisos@x.com')!.enviar({ para: 'ana@x.com', assunto: 'Oi', texto: 'Conta' })
  expect(enviados).toEqual([
    { from: { email: 'avisos@x.com', name: 'Moura Locação' }, to: 'ana@x.com', subject: 'Oi', text: 'Conta' },
  ])
})
test('sem serviço ou remetente, não há carteiro', () => {
  expect(criarCarteiro(undefined, 'avisos@x.com')).toBeUndefined()
  expect(criarCarteiro({} as SendEmail, '')).toBeUndefined()
})
