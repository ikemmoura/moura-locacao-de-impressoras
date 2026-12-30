import { beforeEach, expect, test } from 'vitest'
import { esquemaImpressora, type EntradaImpressora } from '../../shared/contratos/impressora'
import { idsEmSequencia, ImpressorasEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoImpressoras } from './impressoras'

const tecnico = usuarioCom('tecnico')
const financeiro = usuarioCom('financeiro')
const dados = (parte: Partial<EntradaImpressora> = {}) =>
  esquemaImpressora.parse({ numeroSerie: 'S1', marca: 'HP', modelo: 'M1', ...parte })

let repositorio: ImpressorasEmMemoria
let impressoras: CasosDeUsoImpressoras
beforeEach(() => {
  repositorio = new ImpressorasEmMemoria()
  impressoras = new CasosDeUsoImpressoras(repositorio, idsEmSequencia())
})

test('listar repassa busca, status e página', async () => {
  await impressoras.listar({ busca: 'hp', status: 'locada', pagina: 1 })
  expect(repositorio.filtros).toEqual([{ busca: 'hp', status: 'locada', limite: 50, pular: 0 }])
})
test('técnico cadastra e altera, com auditoria', async () => {
  const criada = await impressoras.cadastrar(tecnico, dados())
  const alterada = await impressoras.alterar(tecnico, criada.id, dados({ status: 'manutencao' }))
  expect(await impressoras.buscar(criada.id)).toEqual(alterada)
  expect(alterada.status).toBe('manutencao')
  expect(repositorio.auditorias.map((a) => a.acao)).toEqual(['criar', 'alterar'])
})
test('impressora inexistente falha', async () => {
  await expect(impressoras.buscar('x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
  await expect(impressoras.alterar(tecnico, 'x', dados())).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
test('importar ignora números de série repetidos', async () => {
  await impressoras.cadastrar(tecnico, dados())
  const linhas = [dados(), dados({ numeroSerie: 'S2' }), dados({ numeroSerie: 's2' })]
  expect(await impressoras.importar(financeiro, linhas)).toEqual({ inseridos: 1, repetidos: ['S1', 'S2'] })
})
test('técnico não importa', async () => {
  await expect(impressoras.importar(tecnico, [dados()])).rejects.toMatchObject({ tipo: 'sem-permissao' })
})
