import { expect, test } from 'vitest'
import { competenciaDe, hojeNoBrasil, primeiroDia, somarMeses } from '../../shared/dominio/data'
import { chamar, db } from './preparo'

const MES = competenciaDe(hojeNoBrasil())
const ANTERIOR = somarMeses(MES, -1)
const RETRASADO = somarMeses(MES, -2)

async function criar(rota: string, corpo: unknown) {
  const r = await chamar('POST', rota, corpo)
  expect(r.corpo.erro).toBeUndefined()
  return r.corpo
}
const novoCliente = (nome = 'Sol') =>
  criar('/clientes', { tipo: 'PJ', nome, enderecos: [{ descricao: 'Matriz', logradouro: 'Rua A' }] })
/** "S1" é uma máquina do modelo HP M1, cadastrado só com a quantidade. */
const novaImpressora = async (numeroSerie: string) => {
  const modelo = { marca: 'HP', modelo: numeroSerie.replace('S', 'M'), quantidade: 1 }
  return { modeloId: (await criar('/modelos', modelo)).id as string, numeroSerie }
}
const seriesLivres = async (modeloId: string) =>
  (await chamar('GET', `/modelos/${modeloId}/series-livres`)).corpo
const novoContrato = (clienteId: string, parte = {}) =>
  criar('/contratos', {
    clienteId,
    inicio: primeiroDia(RETRASADO),
    primeiraCompetencia: RETRASADO,
    diaVencimento: 10,
    vigenciaAte: null,
    ...parte,
  })
const instalar = (contrato: any, impressora: any, parte = {}) =>
  criar(`/contratos/${contrato.id}/instalacoes`, {
    ...impressora,
    valorMensalCentavos: 30_000,
    paginas: null,
    instaladaEm: primeiroDia(RETRASADO),
    contadorInicial: 0,
    ...parte,
  })
const gerar = async (competencia: string) =>
  (await chamar('POST', '/cobrancas/geracao', { competencia })).corpo
const doMes = async (competencia: string) =>
  (await chamar('GET', `/cobrancas/mes?competencia=${competencia}`)).corpo
/** Série e motivo de cada impressora que ainda não pode ser cobrada. */
const pendentes = async (competencia: string) =>
  (await doMes(competencia)).flatMap((c: any) =>
    c.impressoras.flatMap((i: any) => (i.motivo ? [[i.numeroSerie, i.motivo]] : [])),
  )
const paginas = { franquia: 1000, preco: 850 }

/** As impressoras por páginas do mês, com os seus contadores. */
async function leiturasDoMes(competencia: string) {
  const { corpo } = await chamar('GET', `/cobrancas/mes?competencia=${competencia}`)
  return corpo.flatMap((c: any) => c.impressoras.flatMap((i: any) => i.leitura ?? []))
}

test('contrato fixo: do cadastro ao recebimento', async () => {
  const [cliente, hp] = [await novoCliente(), await novaImpressora('S1')]
  const contrato = await novoContrato(cliente.id)
  expect(contrato).toMatchObject({ numero: 1, clienteNome: 'Sol' })
  const doModelo = async () => (await chamar('GET', `/modelos/${hp.modeloId}`)).corpo
  expect(await doModelo()).toMatchObject({ quantidade: 1, locadas: 0 })
  const { instalacoes } = await instalar(contrato, hp)
  expect(instalacoes[0]).toMatchObject({ impressora: 'HP M1', numeroSerie: 'S1' })
  expect(await doModelo()).toMatchObject({ quantidade: 1, locadas: 1 })
  expect(await seriesLivres(hp.modeloId)).toEqual([])
  const semNenhuma = await chamar('PUT', `/modelos/${hp.modeloId}`, { ...(await doModelo()), quantidade: 0 })
  expect(semNenhuma.corpo.campo).toBe('quantidade')
  expect((await chamar('GET', '/painel')).corpo.impressoras).toEqual({ disponiveis: 0, locadas: 1 })
  expect((await chamar('GET', '/contratos?q=sol')).corpo.itens[0]).toMatchObject({
    impressorasInstaladas: 1,
    valorMensalCentavos: 30_000,
  })

  expect(await doMes(RETRASADO)).toMatchObject([
    {
      clienteNome: 'Sol',
      impressoras: [{ itens: [{ valorCentavos: 30_000 }], leitura: null }],
      cobrancas: [],
    },
  ])
  expect(await gerar(RETRASADO)).toEqual({ geradas: 1 })
  expect(await gerar(RETRASADO)).toEqual({ geradas: 0 })
  expect(await doMes(RETRASADO)).toMatchObject([
    { impressoras: [], cobrancas: [{ totalCentavos: 30_000, status: 'aberta', contratoNumero: 1 }] },
  ])
  const [cobranca] = (await chamar('GET', '/cobrancas')).corpo.itens
  expect(cobranca).toMatchObject({
    totalCentavos: 30_000,
    contratoNumero: 1,
    vencimento: `${ANTERIOR}-10`,
    status: 'aberta',
  })
  expect((await chamar('GET', '/cobrancas?situacao=atrasada')).corpo.total).toBe(1)
  expect((await chamar('GET', '/cobrancas?situacao=aberta')).corpo.total).toBe(0)
  expect((await chamar('GET', '/painel')).corpo.financeiro).toEqual({
    aReceberCentavos: 0,
    atrasadoCentavos: 30_000,
    recebidoCentavos: 0,
  })
  await criar(`/cobrancas/${cobranca.id}/pagamento`, {
    data: hojeNoBrasil(),
    valorCentavos: 30_500,
    forma: 'pix',
  })
  expect((await chamar('GET', `/cobrancas/${cobranca.id}`)).corpo).toMatchObject({
    status: 'paga',
    pagamento: { valorCentavos: 30_500, forma: 'pix' },
    itens: [{ valorCentavos: 30_000 }],
  })
  expect((await chamar('GET', '/painel')).corpo.financeiro.recebidoCentavos).toBe(30_500)
})

test('contrato por páginas: leituras em sequência, franquia e excedente', async () => {
  const [cliente, hp] = [await novoCliente(), await novaImpressora('S1')]
  const contrato = await novoContrato(cliente.id)
  const { instalacoes } = await instalar(contrato, hp, { paginas })
  const ler = (competencia: string, contador: number) =>
    chamar('PUT', '/leituras', { instalacaoId: instalacoes[0].id, competencia, contador })

  expect((await gerar(RETRASADO)).geradas).toBe(0)
  expect(await pendentes(RETRASADO)).toEqual([['S1', 'Falta o contador']])
  expect((await ler(RETRASADO, 800)).status).toBe(200)
  expect((await ler(ANTERIOR, 700)).corpo.campo).toBe('contador')
  expect((await ler(ANTERIOR, 2800)).status).toBe(200)
  expect((await gerar(ANTERIOR)).geradas).toBe(0)
  expect(await leiturasDoMes(ANTERIOR)).toMatchObject([
    { numeroSerie: 'S1', cobrada: false, anterior: 800, atual: 2800 },
  ])
  expect((await pendentes(ANTERIOR))[0][1]).toMatch('Gere antes')
  expect((await gerar(RETRASADO)).geradas).toBe(1)
  expect((await gerar(ANTERIOR)).geradas).toBe(1)
  const { itens } = (await chamar('GET', `/cobrancas?competencia=${ANTERIOR}`)).corpo
  // 2.000 − 1.000 = 1.000 × R$ 0,085 = R$ 85,00.
  expect(itens[0].totalCentavos).toBe(30_000 + 8500)

  expect((await ler(ANTERIOR, 2900)).status).toBe(409)
})

test('impressora sem leitura não segura as outras e é cobrada depois', async () => {
  const contrato = await novoContrato((await novoCliente()).id)
  const [{ id: s1 }] = (await instalar(contrato, await novaImpressora('S1'), { paginas })).instalacoes
  const { instalacoes } = await instalar(contrato, await novaImpressora('S2'), { paginas })
  const s2 = instalacoes.find((i: any) => i.id !== s1).id
  const ler = (instalacaoId: string, pb: number) =>
    chamar('PUT', '/leituras', { instalacaoId, competencia: RETRASADO, contador: pb })
  await ler(s1, 1100)
  expect((await gerar(RETRASADO)).geradas).toBe(1)
  expect(await pendentes(RETRASADO)).toEqual([['S2', 'Falta o contador']])
  expect((await doMes(RETRASADO))[0].impressoras[0].leitura).toMatchObject({ instalacaoId: s2, atual: null })
  expect((await gerar(RETRASADO)).geradas).toBe(0)
  expect((await ler(s1, 1200)).status).toBe(409)
  expect((await ler(s2, 500)).status).toBe(200)
  expect(await gerar(RETRASADO)).toEqual({ geradas: 1 })
  expect(await pendentes(RETRASADO)).toEqual([])
  const { itens } = (await chamar('GET', '/cobrancas')).corpo
  expect(itens.map((c: any) => c.totalCentavos).toSorted()).toEqual([30_000, 30_850])
})

test('cobrar no meio do mês: valor inteiro, extra instalada depois e cancelamento', async () => {
  const contrato = await novoContrato((await novoCliente()).id)
  await instalar(contrato, await novaImpressora('S1'), { instaladaEm: `${RETRASADO}-15` })
  await gerar(RETRASADO)
  const [cobranca] = (await chamar('GET', '/cobrancas')).corpo.itens
  expect(cobranca.totalCentavos).toBe(30_000)
  await instalar(contrato, await novaImpressora('S2'), {
    instaladaEm: `${RETRASADO}-20`,
    valorMensalCentavos: 1000,
  })
  expect((await gerar(RETRASADO)).geradas).toBe(1)
  await criar(`/cobrancas/${cobranca.id}/cancelamento`, { motivo: 'Valor errado' })
  expect((await doMes(RETRASADO))[0].cobrancas.map((c: any) => c.totalCentavos)).toEqual([1000])
  expect((await gerar(RETRASADO)).geradas).toBe(1)
  const { itens } = (await chamar('GET', '/cobrancas')).corpo
  expect(itens.map((c: any) => [c.status, c.totalCentavos]).toSorted()).toEqual([
    ['aberta', 1000],
    ['aberta', 30_000],
    ['cancelada', 30_000],
  ])
})

test('trocar impressora, reajustar e encerrar', async () => {
  const antigo = primeiroDia(somarMeses(MES, -14))
  const [velha, nova] = [await novaImpressora('S1'), await novaImpressora('S2')]
  const contrato = await novoContrato((await novoCliente()).id, { inicio: antigo })
  const { instalacoes } = await instalar(contrato, velha, { instaladaEm: antigo })
  const saida = { retiradaEm: `${ANTERIOR}-10`, contadorFinal: 10 }
  await criar(`/contratos/${contrato.id}/instalacoes/${instalacoes[0].id}/retirada`, saida)
  expect(await seriesLivres(velha.modeloId)).toEqual(['S1'])
  await instalar(contrato, nova, { instaladaEm: `${ANTERIOR}-10` })
  await gerar(ANTERIOR)
  expect((await chamar('GET', '/cobrancas')).corpo.itens[0].totalCentavos).toBe(30_000)

  const reajustado = await criar(`/contratos/${contrato.id}/reajuste`, {
    data: hojeNoBrasil(),
    percentual: 1000,
  })
  expect(reajustado.instalacoes.map((i: any) => i.valorMensalCentavos)).toEqual([30_000, 33_000])
  expect(
    (await chamar('POST', `/contratos/${contrato.id}/encerramento`, { encerradoEm: hojeNoBrasil() })).status,
  ).toBe(409)
})

test('o banco protege ligações: cliente em uso, impressora em dois contratos', async () => {
  const [cliente, hp] = [await novoCliente(), await novaImpressora('S1')]
  const contrato = await novoContrato(cliente.id)
  await instalar(contrato, hp)
  expect((await chamar('PUT', `/clientes/${cliente.id}`, { ...cliente, ativo: false })).status).toBe(409)
  await expect(
    db
      .prepare(
        `INSERT INTO contrato_impressoras SELECT 'x', contrato_id, impressora_id, valor_mensal_centavos,
        instalada_em, contador_inicial, NULL, NULL, NULL, NULL, NULL FROM contrato_impressoras`,
      )
      .run(),
  ).rejects.toThrow('UNIQUE')
})

test('setores: do contrato à cobrança e às leituras', async () => {
  const cliente = await novoCliente('Prefeitura')
  const contrato = await novoContrato(cliente.id)
  await instalar(contrato, await novaImpressora('S1'), { setor: ' Segurança ' })
  const { instalacoes } = await instalar(contrato, await novaImpressora('S2'), { setor: 'Saúde' })
  const saude = instalacoes.find((i: any) => i.setor === 'Saúde')
  const alterada = await chamar('PUT', `/contratos/${contrato.id}/instalacoes/${saude.id}`, {
    setor: 'Educação',
    valorMensalCentavos: 20_000,
    paginas: null,
  })
  expect(alterada.corpo.instalacoes.map((i: any) => i.setor).toSorted()).toEqual(['Educação', 'Segurança'])
  await gerar(RETRASADO)
  const [{ id }] = (await chamar('GET', '/cobrancas')).corpo.itens
  const { itens } = (await chamar('GET', `/cobrancas/${id}`)).corpo
  expect(itens.map((i: any) => [i.setor, i.valorCentavos]).toSorted()).toEqual([
    ['Educação', 20_000],
    ['Segurança', 30_000],
  ])
  const porPaginas = await novoContrato(cliente.id)
  await instalar(porPaginas, await novaImpressora('S3'), { setor: 'Obras', paginas })
  expect(await leiturasDoMes(MES)).toMatchObject([{ setor: 'Obras' }])
})

test('por páginas, cada impressora é cobrada e reajustada pelo seu valor', async () => {
  const inicio = primeiroDia(somarMeses(MES, -14))
  const contrato = await novoContrato((await novoCliente()).id, { inicio })
  await instalar(contrato, await novaImpressora('S1'), { setor: 'Saúde', paginas })
  const { instalacoes } = await instalar(contrato, await novaImpressora('S2'), {
    setor: 'Educação',
    valorMensalCentavos: 10_000,
    paginas: { ...paginas, franquia: 100 },
  })
  for (const { id: instalacaoId } of instalacoes)
    await chamar('PUT', '/leituras', { instalacaoId, competencia: RETRASADO, contador: 300 })
  await gerar(RETRASADO)
  const [{ id, totalCentavos }] = (await chamar('GET', '/cobrancas')).corpo.itens
  // Só S2 passou da franquia: 200 × R$ 0,085 = R$ 17,00.
  expect(totalCentavos).toBe(30_000 + 10_000 + 1700)
  const { itens } = (await chamar('GET', `/cobrancas/${id}`)).corpo
  expect(itens.filter((i: any) => i.setor === 'Educação')).toHaveLength(2)
  expect((await chamar('GET', '/contratos')).corpo.itens[0].valorMensalCentavos).toBe(40_000)

  const reajuste = { data: hojeNoBrasil(), percentual: 1000 }
  const reajustado = await criar(`/contratos/${contrato.id}/reajuste`, reajuste)
  const depois = reajustado.instalacoes.map((i: any) => [i.valorMensalCentavos, i.paginas]).toSorted()
  expect(depois).toEqual([
    [11_000, { franquia: 100, preco: 935 }],
    [33_000, { ...paginas, preco: 935 }],
  ])
})

test('valor fixo e por páginas no mesmo contrato, e a mudança de um para o outro', async () => {
  const contrato = await novoContrato((await novoCliente()).id)
  const [fixa] = (await instalar(contrato, await novaImpressora('S1'))).instalacoes
  await instalar(contrato, await novaImpressora('S2'), { paginas })
  expect((await chamar('GET', '/contratos')).corpo.itens[0].temPaginas).toBe(true)
  expect((await leiturasDoMes(RETRASADO)).map((l: any) => l.numeroSerie)).toEqual(['S2'])
  expect((await gerar(RETRASADO)).geradas).toBe(1)
  expect(await pendentes(RETRASADO)).toEqual([['S2', 'Falta o contador']])

  const mudanca = {
    setor: null,
    valorMensalCentavos: 10_000,
    paginas,
    contadorAtual: 50_000,
  }
  await chamar('PUT', `/contratos/${contrato.id}/instalacoes/${fixa.id}`, mudanca)
  const ler = { instalacaoId: fixa.id, competencia: ANTERIOR, contador: 51_200 }
  expect((await chamar('PUT', '/leituras', ler)).status).toBe(200)
  await gerar(ANTERIOR)
  const { itens } = (await chamar('GET', `/cobrancas?competencia=${ANTERIOR}`)).corpo
  // Só as 1.200 páginas depois da mudança: 200 × R$ 0,085 = R$ 17,00.
  expect(itens.map((c: any) => c.totalCentavos)).toEqual([11_700])
})

test('contrato criado de uma vez com todas as impressoras, ou nada', async () => {
  const cliente = await novoCliente()
  const { id: modeloId } = await criar('/modelos', { marca: 'HP', modelo: 'M1', quantidade: 30 })
  const impressora = (n: number) => ({
    modeloId,
    numeroSerie: `s${n}`,
    setor: n % 2 ? 'Saúde' : null,
    valorMensalCentavos: 10_000 + n,
    paginas: n % 2 ? paginas : null,
    contadorInicial: n,
  })
  const impressoras = Array.from({ length: 30 }, (_, n) => impressora(n))
  const dados = { clienteId: cliente.id, inicio: primeiroDia(RETRASADO), primeiraCompetencia: RETRASADO }
  const contrato = await criar('/contratos', { ...dados, diaVencimento: 10, impressoras })
  expect(contrato.instalacoes).toHaveLength(30)
  expect(contrato.instalacoes.find((i: any) => i.numeroSerie === 'S3')).toMatchObject({
    setor: 'Saúde',
    paginas,
    valorMensalCentavos: 10_003,
    instaladaEm: dados.inicio,
    contadorInicial: 3,
    retiradaEm: null,
  })
  expect((await chamar('GET', `/modelos/${modeloId}`)).corpo.locadas).toBe(30)

  const repetida = { ...dados, diaVencimento: 10, impressoras: [impressora(3)] }
  const recusado = await chamar('POST', '/contratos', repetida)
  expect([recusado.status, recusado.corpo.campo]).toEqual([409, 'impressoras.0.numeroSerie'])
  const semValor = { ...dados, diaVencimento: 10, impressoras: [{ ...impressora(40), numeroSerie: '' }] }
  expect((await chamar('POST', '/contratos', semValor)).corpo.campo).toBe('impressoras.0.numeroSerie')
  expect((await chamar('GET', '/contratos')).corpo.total).toBe(1)
})
