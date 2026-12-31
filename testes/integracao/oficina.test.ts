import { expect, test } from 'vitest'
import { competenciaDe, hojeNoBrasil, primeiroDia, somarDias } from '../../shared/dominio/data'
import { chamar, db } from './preparo'

const HOJE = hojeNoBrasil()
const MES = competenciaDe(HOJE)

async function criar(rota: string, corpo: unknown) {
  const r = await chamar('POST', rota, corpo)
  expect(r.corpo.erro).toBeUndefined()
  return r.corpo
}
const produto = (parte: object = {}) => criar('/estoque', { nome: 'Rolo fusor', categoria: 'peca', ...parte })
const comprar = (id: string, quantidade: number, custoCentavos: number, data = HOJE) =>
  criar(`/estoque/${id}/compras`, { quantidade, custoCentavos, data })
const modelo = () => criar('/modelos', { marca: 'HP', modelo: 'M402', quantidade: 2 })
const impressora = async (numeroSerie = 'S1') =>
  criar('/impressoras', { numeroSerie, modeloId: (await modelo()).id })
const abrir = (impressoraId: string) =>
  chamar('POST', '/manutencoes', { impressoraId, problema: 'Atolando', abertaEm: HOJE })
const conclusao = {
  concluidaEm: HOJE,
  solucao: 'Trocado',
  custoServicoCentavos: 5000,
  destino: 'disponivel',
}

test('estoque: saldo, custo médio, histórico e filtros', async () => {
  const { id } = await produto({ serveEm: 'HP M402', avisarEm: 2 })
  await comprar(id, 2, 10_000)
  await comprar(id, 2, 14_000)
  const { id: impressoraId } = await impressora()
  const saida = { quantidade: 2, impressoraId, data: somarDias(HOJE, -1) }
  expect(await criar(`/estoque/${id}/saidas`, saida)).toMatchObject({ saldo: 2, custoCentavos: 12_000 })
  expect((await chamar('GET', '/estoque?situacao=acabando&q=m402')).corpo.total).toBe(1)
  expect((await chamar('GET', '/estoque?categoria=toner')).corpo.total).toBe(0)
  expect((await chamar('GET', '/painel')).corpo.produtosAcabando).toBe(1)

  await criar(`/estoque/${id}/contagens`, { contado: 5, data: HOJE })
  const historico = (await chamar('GET', `/estoque/${id}/movimentos`)).corpo.itens
  expect(historico.map((m: any) => m.quantidade)).toEqual([3, 2, 2, -2])
  expect(historico[3]).toMatchObject({ impressora: 'HP M402, série S1', devolvido: false })

  const devolver = () => chamar('POST', `/estoque/movimentos/${historico[3].id}/devolucao`)
  expect((await devolver()).corpo.saldo).toBe(7)
  expect(await devolver()).toMatchObject({ status: 409, corpo: { erro: 'Esta saída já foi devolvida' } })
  expect((await chamar('GET', `/estoque/${id}`)).corpo).toMatchObject({ saldo: 7, custoCentavos: 12_000 })
})

test('estoque: nome único e saldo que nunca fica negativo, nem com saídas simultâneas', async () => {
  const { id } = await produto()
  expect((await chamar('POST', '/estoque', { nome: 'ROLO fusor', categoria: 'peca' })).status).toBe(409)
  await comprar(id, 1, 100)
  const saida = () =>
    chamar('POST', `/estoque/${id}/saidas`, { quantidade: 1, impressoraId: null, data: HOJE })
  const respostas = await Promise.all([saida(), saida(), saida()])
  expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409])
  await expect(db.prepare('UPDATE produtos SET saldo = -1').run()).rejects.toThrow(/CHECK/)
  const soma = await db.prepare('SELECT sum(quantidade) n FROM movimentos_estoque').first()
  expect([soma.n, (await chamar('GET', `/estoque/${id}`)).corpo.saldo]).toEqual([0, 0])
})

test('chamado: peças, custos, status da impressora e um aberto por vez', async () => {
  const { id: produtoId } = await produto()
  await comprar(produtoId, 5, 4000)
  const { id: impressoraId } = await impressora()
  // Toner entregue antes do chamado também é custo da impressora.
  await criar(`/estoque/${produtoId}/saidas`, { quantidade: 1, impressoraId, data: HOJE })
  const { id, numero } = (await abrir(impressoraId)).corpo
  expect(numero).toBe(1)
  expect((await abrir(impressoraId)).status).toBe(409)
  expect((await chamar('GET', '/painel')).corpo).toMatchObject({
    manutencoesAbertas: 1,
    impressoras: { manutencao: 1 },
  })

  await criar(`/manutencoes/${id}/pecas`, { produtoId, quantidade: 1 })
  const { pecas } = await criar(`/manutencoes/${id}/pecas`, { produtoId, quantidade: 2 })
  expect(pecas.map((p: any) => p.quantidade)).toEqual([1, 2])
  await chamar('POST', `/manutencoes/${id}/pecas/${pecas[0].movimentoId}/devolucao`)
  const pronta = (await chamar('POST', `/manutencoes/${id}/conclusao`, conclusao)).corpo
  expect(pronta).toMatchObject({
    status: 'concluida',
    statusImpressora: 'disponivel',
    pecas: [{ produto: 'Rolo fusor', quantidade: 2, custoCentavos: 4000 }],
    custoPecasCentavos: 8000,
    custoDaImpressoraCentavos: 17_000,
  })
  expect((await chamar('GET', '/manutencoes')).corpo.total).toBe(0)
  expect((await chamar('GET', '/manutencoes?situacao=concluida&q=s1')).corpo.itens[0]).toMatchObject({
    impressora: 'HP M402',
    custoPecasCentavos: 8000,
  })
  expect((await abrir(impressoraId)).corpo.numero).toBe(2)
  expect((await chamar('POST', `/manutencoes/${id}/reabertura`)).status).toBe(409)
})

test('chamado de impressora instalada mostra cliente e setor, mesmo depois da retirada', async () => {
  const cliente = await criar('/clientes', { tipo: 'PJ', nome: 'Padaria Sol' })
  const contrato = await criar('/contratos', {
    clienteId: cliente.id,
    modalidade: 'fixo',
    inicio: primeiroDia(MES),
    primeiraCompetencia: MES,
    diaVencimento: 10,
    vigenciaAte: null,
  })
  const { modeloId, numeroSerie, id: impressoraId } = await impressora()
  const { instalacoes } = await criar(`/contratos/${contrato.id}/instalacoes`, {
    modeloId,
    numeroSerie,
    enderecoId: null,
    setor: 'Caixa',
    instaladaEm: primeiroDia(MES),
    contadorInicial: { pb: 0, cor: 0 },
    valorMensalCentavos: 10_000,
    paginas: null,
  })
  const chamado = (await abrir(impressoraId)).corpo
  expect(chamado).toMatchObject({
    clienteNome: 'Padaria Sol',
    setor: 'Caixa',
    statusImpressora: 'locada',
  })
  const retirada = { retiradaEm: HOJE, contadorFinal: { pb: 0, cor: 0 }, destino: 'manutencao' }
  await criar(`/contratos/${contrato.id}/instalacoes/${instalacoes[0].id}/retirada`, retirada)
  expect((await chamar('GET', '/manutencoes?q=padaria+hp')).corpo.total).toBe(1)
  const cancelado = await chamar('POST', `/manutencoes/${chamado.id}/cancelamento`, { motivo: 'Engano' })
  expect(cancelado.corpo).toMatchObject({ status: 'cancelada', statusImpressora: 'disponivel' })
})
