import { beforeEach, expect, test } from 'vitest'
import { esquemaImpressora, type EntradaImpressora } from '../../shared/contratos/impressora'
import { idsEmSequencia, ImpressorasEmMemoria, ModelosEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoImpressoras } from './impressoras'

const tecnico = usuarioCom('tecnico')
const dados = (parte: Partial<EntradaImpressora> = {}) =>
  esquemaImpressora.parse({ numeroSerie: 's1', ...parte })
const nova = (parte: Partial<EntradaImpressora> = {}) => ({ ...dados(parte), modeloId: 'm1' })

let repositorio: ImpressorasEmMemoria
let impressoras: CasosDeUsoImpressoras
let instalada: boolean
beforeEach(() => {
  instalada = false
  repositorio = new ImpressorasEmMemoria()
  const hp = { id: 'm1', marca: 'HP', modelo: 'M402', colorida: true, quantidade: 1, observacoes: null }
  impressoras = new CasosDeUsoImpressoras(
    repositorio,
    new ModelosEmMemoria(repositorio, [hp]),
    { impressoraEstaInstalada: async () => instalada },
    idsEmSequencia(),
  )
})

test('listar repassa busca e página', async () => {
  await impressoras.listar({ busca: 'hp', pagina: 1 })
  expect(repositorio.filtros).toEqual([{ busca: 'hp', limite: 50, pular: 0 }])
})
test('identifica uma máquina da quantidade e altera, com auditoria', async () => {
  const criada = await impressoras.identificar(tecnico, nova())
  expect(criada).toMatchObject({ numeroSerie: 'S1', marca: 'HP', colorida: true })
  const alterada = await impressoras.alterar(tecnico, criada.id, dados({ status: 'manutencao' }))
  expect(await impressoras.buscar(criada.id)).toEqual(alterada)
  expect(alterada).toMatchObject({ status: 'manutencao', modeloId: 'm1' })
  expect(repositorio.auditorias.map((a) => a.acao)).toEqual(['criar', 'alterar'])
})
test('não identifica mais máquinas que a quantidade, nem de modelo inexistente', async () => {
  await impressoras.identificar(tecnico, nova())
  await expect(impressoras.identificar(tecnico, nova({ numeroSerie: 'S2' }))).rejects.toMatchObject({
    tipo: 'conflito',
    campo: 'numeroSerie',
  })
  await expect(impressoras.identificar(tecnico, { ...nova(), modeloId: 'x' })).rejects.toMatchObject({
    campo: 'modeloId',
  })
})
test('impressora inexistente falha', async () => {
  await expect(impressoras.alterar(tecnico, 'x', dados())).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
test('status de impressora em contrato só muda pela retirada', async () => {
  const locada = await impressoras.identificar(tecnico, nova({ status: 'locada' }))
  instalada = true
  await expect(impressoras.alterar(tecnico, locada.id, dados({ status: 'baixada' }))).rejects.toMatchObject({
    tipo: 'conflito',
    campo: 'status',
  })
  const mesma = dados({ status: 'locada', patrimonio: 'P1' })
  expect(await impressoras.alterar(tecnico, locada.id, mesma)).toMatchObject({ patrimonio: 'P1' })
})
