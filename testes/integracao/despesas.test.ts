import { expect, test } from 'vitest'
import { montarRotinaDiaria } from '../../backend/index'
import { competenciaDe, hojeNoBrasil, primeiroDia, somarDias, somarMeses } from '../../shared/dominio/data'
import { chamar, db } from './preparo'

const HOJE = hojeNoBrasil()
const MES = competenciaDe(HOJE)
const PROXIMO = somarMeses(MES, 1)

async function criar(rota: string, corpo: unknown) {
  const r = await chamar('POST', rota, corpo)
  expect(r.corpo.erro).toBeUndefined()
  return r.corpo
}
const luz = {
  descricao: 'Energia elétrica',
  categoria: 'energia',
  fornecedor: 'Companhia',
  valorCentavos: 30_000,
  valorVaria: true,
  diaVencimento: 1,
  inicio: PROXIMO,
}
const avulsa = (vencimento: string, descricao = 'Conserto') =>
  criar('/contas', { descricao, categoria: 'veiculos', valorCentavos: 10_000, vencimento })
const listar = async (filtro = '') => (await chamar('GET', `/contas${filtro}`)).corpo

test('despesa fixa: lança, atualiza, desativa e reativa a conta do próximo mês', async () => {
  const despesa = await criar('/despesas-fixas', luz)
  const [conta] = (await listar()).itens
  expect(conta).toMatchObject({
    competencia: PROXIMO,
    vencimento: primeiroDia(PROXIMO),
    status: 'aberta',
    prevista: true,
    ajustada: false,
  })
  const alterar = (parte: object) => chamar('PUT', `/despesas-fixas/${despesa.id}`, { ...despesa, ...parte })
  await alterar({ valorCentavos: 35_000, diaVencimento: 2 })
  expect((await listar()).itens).toEqual([{ ...conta, valorCentavos: 35_000, vencimento: `${PROXIMO}-02` }])
  await alterar({ ativa: false })
  expect((await listar()).total).toBe(0)
  expect((await listar('?situacao=cancelada')).total).toBe(1)
  await alterar({})
  expect((await listar()).itens).toEqual([conta])
})

test('conta conferida deixa de ser prevista e a despesa fixa não a sobrescreve', async () => {
  const despesa = await criar('/despesas-fixas', luz)
  const [conta] = (await listar()).itens
  await chamar('PUT', `/contas/${conta.id}`, { ...conta, valorCentavos: 28_750 })
  await chamar('PUT', `/despesas-fixas/${despesa.id}`, { ...despesa, valorCentavos: 99_999 })
  expect((await listar()).itens[0]).toMatchObject({ valorCentavos: 28_750, prevista: false })
})

test('avulsas: ordem, filtros, avisos, pagamento e totais', async () => {
  const atrasada = await avulsa(somarDias(HOJE, -2), 'Troca de óleo')
  await avulsa(somarDias(HOJE, 7), 'Peças')
  await avulsa(somarDias(HOJE, 8), 'Pneus')
  expect((await listar()).itens.map((c: any) => c.descricao)).toEqual(['Troca de óleo', 'Peças', 'Pneus'])
  expect((await listar('?q=oleo')).total).toBe(1)
  expect((await listar('?situacao=atrasada')).total).toBe(1)
  expect((await listar('?categoria=agua')).total).toBe(0)
  expect((await chamar('GET', '/contas/avisos')).corpo).toHaveLength(2)
  await criar(`/contas/${atrasada.id}/pagamento`, { data: HOJE, valorCentavos: 10_500, forma: 'pix' })
  expect((await listar('?situacao=paga')).itens[0].pagamento).toEqual({
    data: HOJE,
    valorCentavos: 10_500,
    forma: 'pix',
  })
  expect((await chamar('GET', '/painel')).corpo.despesas).toEqual({
    aPagarCentavos: 20_000,
    atrasadoCentavos: 0,
    pagoCentavos: 10_500,
  })
})

test('rotina diária: lança o que falta, não duplica, e avisa por e-mail', async () => {
  await criar('/despesas-fixas', luz)
  await db.prepare('DELETE FROM contas').run()
  await avulsa(HOJE)
  const enviados: any[] = []
  const EMAIL = { send: async (m: unknown) => (enviados.push(m), { messageId: '1' }) } as unknown as SendEmail
  const rotina = montarRotinaDiaria({ DB: db, EMAIL, EMAIL_REMETENTE: 'avisos@x.com' })
  await rotina.executar()
  await rotina.executar()
  expect((await listar()).total).toBe(2)
  expect(enviados).toHaveLength(2)
  expect(enviados[0]).toMatchObject({ to: 'chefe@x.com' })
  expect(enviados[0].text).toContain('Vence hoje')
  const { results } = await db.prepare('SELECT * FROM log_auditoria WHERE usuario_id IS NULL').all()
  expect(results).toHaveLength(1)
})
