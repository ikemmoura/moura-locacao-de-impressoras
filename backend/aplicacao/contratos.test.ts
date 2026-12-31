import { beforeEach, describe, expect, test } from 'vitest'
import { esquemaCliente } from '../../shared/contratos/cliente'
import type { DadosInstalacao, DadosNovoContrato, DadosRetirada } from '../../shared/contratos/contrato'
import type { Impressora } from '../../shared/dominio/impressora'
import { CasosDeUsoContratos } from './contratos'
import {
  ClientesEmMemoria,
  ContratosEmMemoria,
  idsEmSequencia,
  ImpressorasEmMemoria,
  LeiturasEmMemoria,
  ModelosEmMemoria,
  usuarioCom,
} from './dubles'

const ator = usuarioCom('financeiro')
const paginas = { franquia: 3000, preco: 800 }
const termos: DadosNovoContrato = {
  clienteId: 'sol',
  inicio: '2026-01-10',
  vigenciaAte: null,
  primeiraCompetencia: '2026-01',
  diaVencimento: 10,
  observacoes: null,
  impressoras: [],
}
const instalacao = (parte: Partial<DadosInstalacao> = {}): DadosInstalacao => ({
  modeloId: 'm1',
  numeroSerie: 'S1',
  setor: null,
  paginas: null,
  valorMensalCentavos: 30_000,
  instaladaEm: '2026-01-10',
  contadorInicial: 100,
  ...parte,
})
const retirada = (parte: Partial<DadosRetirada> = {}): DadosRetirada => ({
  retiradaEm: '2026-05-10',
  contadorFinal: 500,
  ...parte,
})

let repositorio: ContratosEmMemoria
let modelos: ModelosEmMemoria
let leituras: LeiturasEmMemoria
let contratos: CasosDeUsoContratos
beforeEach(() => {
  const cliente = {
    ...esquemaCliente.parse({ tipo: 'PJ', nome: 'Sol' }),
    contatos: [],
    enderecos: [],
  }
  const doModelo = { marca: 'HP', modelo: 'M1' }
  const impressoras = new ImpressorasEmMemoria([{ ...doModelo, id: 'p1', modeloId: 'm1', numeroSerie: 'S1' }])
  const instaladas = () => repositorio.itens.flatMap((c) => c.instalacoes).filter((i) => !i.retiradaEm)
  modelos = new ModelosEmMemoria(
    [{ ...doModelo, id: 'm1', observacoes: null, quantidade: 2 }],
    () => instaladas().length,
  )
  repositorio = new ContratosEmMemoria()
  leituras = new LeiturasEmMemoria(() => repositorio.itens.flatMap((c) => c.instalacoes))
  contratos = new CasosDeUsoContratos(
    repositorio,
    new ClientesEmMemoria([
      { ...cliente, id: 'sol' },
      { ...cliente, id: 'inativo', ativo: false },
    ]),
    impressoras,
    modelos,
    leituras,
    idsEmSequencia(),
  )
})
const comImpressora = async (parte: Partial<DadosInstalacao> = {}) => {
  const { id } = await contratos.criar(ator, termos)
  const contrato = await contratos.instalar(ator, id, instalacao(parte))
  return { id, instalada: contrato.instalacoes[0]!.id }
}

test('técnico não vê nem altera contratos', async () => {
  const tecnico = usuarioCom('tecnico')
  await expect(contratos.listar(tecnico, { pagina: 1 })).rejects.toMatchObject({ tipo: 'sem-permissao' })
  await expect(contratos.criar(tecnico, termos)).rejects.toMatchObject({ tipo: 'sem-permissao' })
})
test('cria só para cliente ativo', async () => {
  expect(await contratos.criar(ator, termos)).toMatchObject({ numero: 1, encerradoEm: null })
  await expect(contratos.criar(ator, { ...termos, clienteId: 'inativo' })).rejects.toMatchObject({
    campo: 'clienteId',
  })
})
describe('criar já com as impressoras', () => {
  const impressora = (numeroSerie: string, parte: Partial<DadosInstalacao> = {}) => {
    const { instaladaEm: _, ...dados } = instalacao({ numeroSerie, ...parte })
    return dados
  }
  const criar = (...impressoras: DadosNovoContrato['impressoras']) =>
    contratos.criar(ator, { ...termos, impressoras })

  test('instala todas no dia em que o contrato começa', async () => {
    const nova = impressora('S9', { setor: 'Saúde', paginas, valorMensalCentavos: 18_000 })
    const { id, instalacoes } = await criar(impressora('S1'), nova)
    expect(instalacoes).toMatchObject([
      { contratoId: id, impressoraId: 'p1', instaladaEm: termos.inicio, valorMensalCentavos: 30_000 },
      { setor: 'Saúde', paginas, valorMensalCentavos: 18_000 },
    ])
    expect(repositorio.novas).toMatchObject([{ numeroSerie: 'S9' }])
    expect(repositorio.auditorias).toHaveLength(1)
  })
  test('se uma não pode, nada é gravado, e o erro diz qual', async () => {
    await expect(criar(impressora('S9'), impressora('S9'))).rejects.toThrow('repetido')
    const repetida = criar(impressora('S9'), impressora('S9'))
    await expect(repetida).rejects.toMatchObject({ campo: 'impressoras.1.numeroSerie' })
    // O modelo só tem duas máquinas.
    const demais = criar(impressora('S1'), impressora('S8'), impressora('S9'))
    await expect(demais).rejects.toMatchObject({ campo: 'impressoras.2.modeloId' })
    expect(repositorio.itens).toEqual([])
  })
})
test('altera os termos', async () => {
  const { id } = await contratos.criar(ator, termos)
  const novos = { vigenciaAte: '2027-01-10', diaVencimento: 5, observacoes: 'x' }
  expect(await contratos.alterar(ator, id, novos)).toMatchObject(novos)
})

describe('instalar', () => {
  test('põe a impressora no contrato', async () => {
    const { id } = await comImpressora()
    expect((await contratos.buscar(ator, id)).instalacoes).toHaveLength(1)
    expect(repositorio.auditorias.at(-1)).toMatchObject({ acao: 'instalar', entidadeId: id })
  })
  test('recusa impressora ocupada, de outro modelo ou com data antes do contrato', async () => {
    const { id } = await comImpressora()
    const casos: [Partial<DadosInstalacao>, string][] = [
      [{}, 'numeroSerie'],
      [{ modeloId: 'm2', numeroSerie: 'S1' }, 'numeroSerie'],
      [{ modeloId: 'm2', numeroSerie: 'S9' }, 'modeloId'],
      [{ instaladaEm: '2026-01-09' }, 'instaladaEm'],
    ]
    for (const [parte, campo] of casos)
      await expect(contratos.instalar(ator, id, instalacao(parte))).rejects.toMatchObject({ campo })
  })
  test('número de série novo tira uma máquina da quantidade, até acabar', async () => {
    const { id } = await contratos.criar(ator, termos)
    await contratos.instalar(ator, id, instalacao({ numeroSerie: 'S9' }))
    expect(repositorio.novas).toMatchObject([{ modeloId: 'm1', numeroSerie: 'S9', marca: 'HP' }])
    modelos.itens[0]!.quantidade = 1
    await expect(contratos.instalar(ator, id, instalacao({ numeroSerie: 'S10' }))).rejects.toThrow(
      'aumente a quantidade',
    )
  })
  test('máquina que voltou é reconhecida, mas precisa caber na quantidade', async () => {
    const { id } = await comImpressora()
    expect(repositorio.novas).toEqual([])
    const { instalacoes } = await contratos.buscar(ator, id)
    expect(instalacoes[0]!.impressoraId).toBe('p1')
    await contratos.retirar(ator, id, instalacoes[0]!.id, retirada())
    modelos.itens[0]!.quantidade = 0
    await expect(contratos.instalar(ator, id, instalacao())).rejects.toMatchObject({ campo: 'modeloId' })
  })
  test('o mesmo contrato aceita valor fixo e por páginas', async () => {
    const { id } = await comImpressora()
    const depois = await contratos.instalar(ator, id, instalacao({ numeroSerie: 'S9', paginas }))
    expect(depois.instalacoes.map((i) => i.paginas)).toEqual([null, paginas])
  })
})

describe('retirar', () => {
  test('guarda o contador final e libera a impressora', async () => {
    const { id, instalada } = await comImpressora()
    const depois = await contratos.retirar(ator, id, instalada, retirada())
    expect(depois.instalacoes[0]).toMatchObject({
      retiradaEm: '2026-05-10',
      contadorFinal: 500,
    })
    expect(await repositorio.impressorasInstaladas(['p1'])).toEqual([])
    await expect(contratos.retirar(ator, id, instalada, retirada())).rejects.toMatchObject({
      tipo: 'nao-encontrado',
    })
  })
  test('confere datas e contadores com a última leitura', async () => {
    const { id, instalada } = await comImpressora({ paginas })
    leituras.leituras = [
      {
        id: 'l',
        instalacaoId: instalada,
        competencia: '2026-04',
        data: '2026-04-30',
        contador: 400,
      },
    ]
    const tentar = (parte: Partial<DadosRetirada>) => contratos.retirar(ator, id, instalada, retirada(parte))
    await expect(tentar({ retiradaEm: '2026-01-10' })).rejects.toMatchObject({ campo: 'retiradaEm' })
    await expect(tentar({ retiradaEm: '2026-04-01' })).rejects.toMatchObject({ campo: 'retiradaEm' })
    await expect(tentar({ contadorFinal: 399 })).rejects.toMatchObject({
      campo: 'contadorFinal',
    })
    repositorio.cobradas = ['2026-04']
    // Dia 1º fecha abril, já cobrado: só aceita se não houver páginas novas.
    await expect(tentar({ retiradaEm: '2026-05-01' })).rejects.toThrow('04/2026')
    await tentar({ retiradaEm: '2026-05-01', contadorFinal: 400 })
  })
})

describe('reajustar', () => {
  test('só depois de um ano, e muda valores fixos', async () => {
    const { id } = await comImpressora()
    await expect(contratos.reajustar(ator, id, { data: '2027-01-09', percentual: 500 })).rejects.toThrow(
      '10/01/2027',
    )
    const depois = await contratos.reajustar(ator, id, { data: '2027-01-10', percentual: 500 })
    expect(depois).toMatchObject({
      ultimoReajuste: '2027-01-10',
      instalacoes: [{ valorMensalCentavos: 31_500 }],
    })
  })
  test('muda mínimo e preços por página', async () => {
    const { id } = await comImpressora({ paginas })
    const depois = await contratos.reajustar(ator, id, { data: '2027-01-10', percentual: 1000 })
    expect(depois.instalacoes[0]).toMatchObject({
      valorMensalCentavos: 33_000,
      paginas: { ...paginas, preco: 880 },
    })
  })
})

test('muda o setor e o valor de uma impressora', async () => {
  const { id, instalada } = await comImpressora()
  const novas = { setor: 'Educação', valorMensalCentavos: 25_000, paginas: null }
  const depois = await contratos.alterarInstalacao(ator, id, instalada, novas)
  expect(depois.instalacoes[0]).toMatchObject(novas)
  expect(repositorio.auditorias.at(-1)).toMatchObject({ dados: { antes: { setor: null }, depois: novas } })
})
test('por páginas, cada impressora tem o seu mínimo e a sua franquia', async () => {
  const { id, instalada } = await comImpressora({ paginas })
  const novas = {
    setor: 'Saúde',
    valorMensalCentavos: 25_000,
    paginas: { ...paginas, franquia: 500 },
  }
  const depois = await contratos.alterarInstalacao(ator, id, instalada, novas)
  expect(depois.instalacoes[0]).toMatchObject(novas)
})
test('de valor fixo para páginas, conta a partir do contador atual', async () => {
  const { id, instalada } = await comImpressora()
  const mudar = (contadorAtual?: number) =>
    contratos.alterarInstalacao(ator, id, instalada, {
      setor: null,
      valorMensalCentavos: 25_000,
      paginas,
      contadorAtual,
    })
  await expect(mudar()).rejects.toMatchObject({ campo: 'contadorAtual' })
  await expect(mudar(99)).rejects.toMatchObject({ campo: 'contadorAtual' })
  expect((await mudar(900)).instalacoes[0]).toMatchObject({ contadorInicial: 900, paginas })
  // Já por páginas, mudar o valor não mexe no contador.
  expect((await mudar(5000)).instalacoes[0]!.contadorInicial).toBe(900)
})
test('encerra só sem impressoras, e depois nada mais muda', async () => {
  const { id, instalada } = await comImpressora()
  await expect(contratos.encerrar(ator, id, '2026-06-01')).rejects.toThrow('Retire todas')
  await contratos.retirar(ator, id, instalada, retirada())
  await expect(contratos.encerrar(ator, id, '2026-05-09')).rejects.toMatchObject({ campo: 'encerradoEm' })
  expect(await contratos.encerrar(ator, id, '2026-05-10')).toMatchObject({ encerradoEm: '2026-05-10' })
  await expect(contratos.instalar(ator, id, instalacao())).rejects.toMatchObject({ tipo: 'conflito' })
})
