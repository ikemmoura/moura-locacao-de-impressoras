import { expect, test } from 'vitest'
import type { ResumoConta } from '../../shared/dominio/despesa'
import { escreverAviso } from './email-de-aviso'

const conta = (descricao: string, vencimento: string, prevista = false) =>
  ({ descricao, vencimento, prevista, valorCentavos: 123_456 }) as ResumoConta

test('separa atrasadas das próximas, com prazo e valor', () => {
  const contas = [
    conta('Aluguel', '2026-05-08'),
    conta('Água', '2026-05-09'),
    conta('Luz', '2026-05-13', true),
  ]
  const { assunto, texto } = escreverAviso(contas, '2026-05-10')
  expect(assunto).toBe('Moura: 2 contas atrasadas e 1 conta perto do vencimento')
  expect(texto.replace(/\u00a0/g, ' ')).toBe(
    [
      'ATRASADAS\n- Aluguel: R$ 1.234,56. Venceu há 2 dias, 08/05/2026.\n- Água: R$ 1.234,56. Venceu ontem, 09/05/2026.',
      'PERTO DO VENCIMENTO\n- Luz: R$ 1.234,56 (previsto). Vence em 3 dias, 13/05/2026.',
      'Depois de pagar, registre em Despesas para parar de receber o aviso.',
    ].join('\n\n'),
  )
})
test('sem atrasadas, não mostra a seção vazia', () => {
  expect(escreverAviso([conta('Luz', '2026-05-10')], '2026-05-10').texto).not.toContain('ATRASADAS')
})
