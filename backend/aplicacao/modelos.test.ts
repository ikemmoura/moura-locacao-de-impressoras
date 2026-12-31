import { beforeEach, expect, test } from 'vitest'
import type { DadosModelo } from '../../shared/dominio/modelo'
import { idsEmSequencia, ImpressorasEmMemoria, ModelosEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoModelos } from './modelos'

const tecnico = usuarioCom('tecnico')
const financeiro = usuarioCom('financeiro')
const hp: DadosModelo = { marca: 'HP', modelo: 'M402', quantidade: 5, observacoes: null }

let locadas: number
let repositorio: ModelosEmMemoria
let modelos: CasosDeUsoModelos
beforeEach(() => {
  locadas = 0
  const hpS1 = { id: 'i1', modeloId: 'm', marca: 'HP', modelo: 'M402', numeroSerie: 'S1' }
  const impressoras = new ImpressorasEmMemoria([hpS1])
  repositorio = new ModelosEmMemoria([], () => locadas)
  modelos = new CasosDeUsoModelos(repositorio, impressoras, idsEmSequencia())
})

test('técnico cadastra e muda a quantidade, com auditoria', async () => {
  const { id } = await modelos.cadastrar(tecnico, hp)
  expect(await modelos.alterar(tecnico, id, { ...hp, quantidade: 8 })).toMatchObject({ quantidade: 8 })
  expect(repositorio.auditorias.map((a) => [a.acao, a.entidade])).toEqual([
    ['criar', 'modelo'],
    ['alterar', 'modelo'],
  ])
})
test('dar baixa é diminuir a quantidade, até o que está em contratos', async () => {
  const { id } = await modelos.cadastrar(tecnico, hp)
  locadas = 2
  await expect(modelos.alterar(tecnico, id, { ...hp, quantidade: 1 })).rejects.toMatchObject({
    campo: 'quantidade',
  })
  expect(await modelos.alterar(tecnico, id, { ...hp, quantidade: 2 })).toMatchObject({ quantidade: 2 })
})
test('importar soma as linhas iguais e ignora modelos já cadastrados', async () => {
  await modelos.cadastrar(tecnico, hp)
  const epson = { ...hp, marca: 'Epson', modelo: 'L3250', quantidade: 1 }
  const resultado = await modelos.importar(financeiro, [epson, { ...hp, modelo: 'm402' }, epson])
  expect(resultado).toEqual({ inseridos: 1, repetidos: ['HP m402'] })
  expect(repositorio.itens.at(-1)).toMatchObject({ modelo: 'L3250', quantidade: 2 })
  await expect(modelos.importar(tecnico, [hp])).rejects.toMatchObject({ tipo: 'sem-permissao' })
})
test('lista modelos e os números de série livres de um modelo; modelo inexistente falha', async () => {
  await modelos.listar({ busca: 'hp', pagina: 2 })
  expect(repositorio.filtros).toEqual([{ busca: 'hp', limite: 50, pular: 50 }])
  expect(await modelos.seriesLivres('m')).toEqual(['S1'])
  await expect(modelos.buscar('x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
