import { expect, test } from 'vitest'
import { chamar, db, token } from './preparo'

const cliente = (x = {}) => ({ tipo: 'PJ', nome: 'Padaria São José', documento: '11.222.333/0001-81', ...x })
const modelo = (x = {}) => ({ marca: 'Brother', modelo: 'L5652', quantidade: 5, ...x })

test('autenticação falha fechada', async () => {
  expect((await chamar('GET', '/eu', undefined, { jwt: '' })).status).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { jwt: 'lixo' })).status).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { jwt: await token('chefe@x.com', 'outro') })).status).toBe(
    401,
  )
  expect(
    (await chamar('GET', '/eu', undefined, { jwt: await token('chefe@x.com', 'aud', '-1m') })).status,
  ).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { env: { ACCESS_AUD: '' } })).status).toBe(503)
  // O login de desenvolvimento não vale fora de localhost.
  expect(
    (await chamar('GET', '/eu', undefined, { jwt: '', env: { DEV_USER_EMAIL: 'chefe@x.com' } })).status,
  ).toBe(401)
  expect((await chamar('GET', '/eu', undefined, { email: 'estranho@x.com' })).status).toBe(403)
})

test('administrador inicial só é criado com o sistema vazio', async () => {
  expect((await chamar('GET', '/eu')).corpo).toMatchObject({ email: 'chefe@x.com', papel: 'admin' })
  expect(
    (await chamar('GET', '/eu', undefined, { email: 'b@x.com', env: { ADMIN_EMAIL: 'b@x.com' } })).status,
  ).toBe(403)
})

test('perfis e proteção do próprio administrador', async () => {
  const eu = (await chamar('GET', '/eu')).corpo
  const tec = { email: 'Tec@x.com', nome: 'Téo', papel: 'tecnico' }
  const criado = await chamar('POST', '/usuarios', tec)
  expect(criado.status).toBe(201)
  expect((await chamar('POST', '/usuarios', tec)).status).toBe(409)
  const email = 'tec@x.com'
  expect((await chamar('GET', '/clientes', undefined, { email })).status).toBe(200)
  expect((await chamar('POST', '/clientes', cliente(), { email })).status).toBe(403)
  expect((await chamar('POST', '/clientes/importacao', { linhas: [cliente()] }, { email })).status).toBe(403)
  expect((await chamar('GET', '/usuarios', undefined, { email })).status).toBe(403)
  expect((await chamar('POST', '/modelos', modelo(), { email })).status).toBe(201)
  expect((await chamar('PUT', `/usuarios/${eu.id}`, { ...eu, papel: 'tecnico' })).status).toBe(400)
  await chamar('PUT', `/usuarios/${criado.corpo.id}`, { ...tec, ativo: false })
  expect((await chamar('GET', '/eu', undefined, { email })).status).toBe(403)
})

test('clientes: ciclo completo com contatos e endereços', async () => {
  const a = await chamar(
    'POST',
    '/clientes',
    cliente({
      telefone: '(51) 99999-1234',
      contatos: [{ nome: 'Ana' }, { nome: 'Beto' }],
      enderecos: [{ descricao: 'Matriz', logradouro: 'Rua A', uf: 'rs' }],
    }),
  )
  expect(a.status).toBe(201)
  expect(a.corpo).toMatchObject({ documento: '11222333000181', ativo: true, enderecos: [{ uf: 'RS' }] })
  const [ana] = a.corpo.contatos

  const b = await chamar('PUT', `/clientes/${a.corpo.id}`, {
    ...a.corpo,
    contatos: [{ ...ana, nome: 'Ana Maria' }, { nome: 'Caio' }],
  })
  expect(b.corpo.contatos.map((x: any) => x.nome)).toEqual(['Ana Maria', 'Caio'])
  expect(b.corpo.contatos[0].id).toBe(ana.id)
  expect(b.corpo.enderecos[0].id).toBe(a.corpo.enderecos[0].id)

  // Outro cliente não consegue tomar nem alterar o contato da Ana.
  const c = await chamar('POST', '/clientes', { tipo: 'PF', nome: 'Outro' })
  await chamar('PUT', `/clientes/${c.corpo.id}`, { ...c.corpo, contatos: [{ id: ana.id, nome: 'Invasor' }] })
  expect((await chamar('GET', `/clientes/${a.corpo.id}`)).corpo.contatos[0].nome).toBe('Ana Maria')

  expect((await chamar('POST', '/clientes', cliente())).corpo).toMatchObject({ campo: 'documento' })
  expect((await chamar('POST', '/clientes', cliente({ documento: '123' }))).status).toBe(400)
  expect((await chamar('PUT', '/clientes/nao-existe', cliente())).status).toBe(404)

  for (const q of ['sao jose', 'JOSÉ padaria', '11.222.333/0001', '(51) 99999'])
    expect((await chamar('GET', `/clientes?q=${encodeURIComponent(q)}`)).corpo.total, q).toBe(1)
  expect((await chamar('GET', '/clientes?q=%25')).corpo.total).toBe(0)

  await chamar('PUT', `/clientes/${a.corpo.id}`, { ...b.corpo, ativo: false })
  expect((await chamar('GET', '/clientes')).corpo.total).toBe(1)
  expect((await chamar('GET', '/clientes?situacao=inativos')).corpo.total).toBe(1)
  expect(
    (await db.prepare(`SELECT count(*) n FROM log_auditoria WHERE entidade_id = ?`).bind(a.corpo.id).first())
      .n,
  ).toBe(3)
})

test('impressoras: modelo com quantidade, número de série único, baixa e painel', async () => {
  const { corpo } = await chamar('POST', '/modelos', modelo())
  const semMaquinas = { disponivel: 0, locada: 0, manutencao: 0, baixada: 0 }
  expect(corpo).toMatchObject({ quantidade: 5, colorida: false, contagem: semMaquinas })
  expect((await chamar('POST', '/modelos', modelo({ marca: 'BROTHER' }))).status).toBe(409)

  const identificar = (numeroSerie: string, parte = {}) =>
    chamar('POST', '/impressoras', { modeloId: corpo.id, numeroSerie, ...parte })
  const a = (await identificar('abc1', { valorCompraCentavos: 190050 })).corpo
  expect(a).toMatchObject({ numeroSerie: 'ABC1', marca: 'Brother', valorCompraCentavos: 190050 })
  expect((await identificar(' ABC1 ')).status).toBe(409)
  await identificar('ABC2', { status: 'manutencao' })
  expect((await chamar('PUT', `/modelos/${corpo.id}`, modelo({ quantidade: 1 }))).corpo.campo).toBe(
    'quantidade',
  )
  // Baixar uma máquina diminui a quantidade, e editar a quantidade não a traz de volta.
  await chamar('PUT', `/impressoras/${a.id}`, { ...a, status: 'baixada' })
  expect((await chamar('GET', `/modelos/${corpo.id}`)).corpo.quantidade).toBe(4)
  const editado = await chamar('PUT', `/modelos/${corpo.id}`, modelo({ quantidade: 6 }))
  expect(editado.corpo).toMatchObject({ quantidade: 6, contagem: { baixada: 1, manutencao: 1 } })

  expect((await chamar('GET', '/modelos?q=brother+abc2')).corpo.total).toBe(1)
  expect((await chamar('GET', '/modelos?q=xyz')).corpo.total).toBe(0)
  expect((await chamar('GET', `/modelos/${corpo.id}/impressoras`)).corpo.total).toBe(2)
  expect((await chamar('GET', `/modelos/${corpo.id}/impressoras?livre=1`)).corpo.total).toBe(0)
  expect((await chamar('GET', '/painel')).corpo).toEqual({
    clientesAtivos: 0,
    impressoras: { disponivel: 5, locada: 0, manutencao: 1, baixada: 1 },
    manutencoesAbertas: 0,
    produtosAcabando: 0,
    financeiro: { aReceberCentavos: 0, atrasadoCentavos: 0, recebidoCentavos: 0 },
    despesas: { aPagarCentavos: 0, atrasadoCentavos: 0, pagoCentavos: 0 },
  })
})

test('importação: ignora repetidos, aguenta o lote máximo e não grava lote inválido', async () => {
  await chamar('POST', '/clientes', cliente())
  const r = await chamar('POST', '/clientes/importacao', {
    linhas: [
      cliente({ nome: 'Mesmo CNPJ' }),
      { tipo: 'PJ', nome: 'padaria sao josé' },
      { tipo: 'PJ', nome: 'Nova', enderecos: [{ descricao: 'P', logradouro: 'R' }] },
      { tipo: 'PJ', nome: 'NOVA' },
    ],
  })
  expect(r.corpo).toEqual({ inseridos: 1, repetidos: ['Mesmo CNPJ', 'padaria sao josé', 'NOVA'] })

  const importar = (linhas: object[]) => chamar('POST', '/modelos/importacao', { linhas })
  const linhas = Array.from({ length: 2000 }, (_, i) => modelo({ modelo: `M${i}` }))
  expect((await importar(linhas)).corpo.inseridos).toBe(2000)
  expect((await importar(linhas)).corpo.inseridos).toBe(0)
  const p = (await chamar('GET', '/modelos?pagina=2')).corpo
  expect([p.total, p.itens.length]).toEqual([2000, 50])
  await importar([modelo({ modelo: 'soma' }), modelo({ modelo: 'SOMA', quantidade: 1 })])
  expect((await chamar('GET', '/modelos?q=soma')).corpo.itens[0].quantidade).toBe(6)

  expect((await importar([modelo({ modelo: 'OK' }), modelo({ marca: '' })])).status).toBe(400)
  expect((await chamar('GET', '/modelos?q=ok')).corpo.total).toBe(0)
})

test('recusa envio que não seja JSON', async () => {
  expect((await chamar('POST', '/clientes', cliente(), { tipo: 'text/plain' })).status).toBe(415)
})
