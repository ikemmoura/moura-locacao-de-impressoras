import { beforeEach, expect, test } from 'vitest'
import type { Instalacao } from '../../shared/dominio/contrato'
import { idsEmSequencia, LeiturasEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoLeituras } from './leituras'

const tecnico = usuarioCom('tecnico')
let instalacao: Instalacao
let cobradas: string[]
let repositorio: LeiturasEmMemoria
let leituras: CasosDeUsoLeituras
beforeEach(() => {
  instalacao = {
    id: 'i1',
    contratoId: 'c1',
    impressoraId: 'p1',
    enderecoId: null,
    setor: null,
    paginas: { franquia: 0, preco: 100 },
    valorMensalCentavos: 0,
    instaladaEm: '2026-03-10',
    contadorInicial: 100,
    retiradaEm: null,
    contadorFinal: null,
  }
  cobradas = []
  repositorio = new LeiturasEmMemoria(() => [instalacao])
  leituras = new CasosDeUsoLeituras(
    repositorio,
    { competenciasCobradas: async () => cobradas },
    idsEmSequencia(),
    () => '2026-06-15',
  )
})
const registrar = (competencia: string, contador: number) =>
  leituras.registrar(tecnico, { instalacaoId: 'i1', competencia, contador })

test('técnico registra e corrige a mesma leitura', async () => {
  const primeira = await registrar('2026-04', 500)
  const corrigida = await registrar('2026-04', 450)
  expect(corrigida.id).toBe(primeira.id)
  expect(repositorio.leituras).toEqual([corrigida])
  expect(repositorio.auditorias.map((a) => a.acao)).toEqual(['criar', 'alterar'])
})
test('contador fica entre o mês anterior e o seguinte', async () => {
  await expect(registrar('2026-04', 99)).rejects.toMatchObject({ campo: 'contador' })
  await registrar('2026-05', 800)
  await expect(registrar('2026-04', 801)).rejects.toThrow('mês seguinte')
  await registrar('2026-04', 500)
})
test('recusa mês futuro, fora do período ou já cobrado', async () => {
  await expect(registrar('2026-07', 500)).rejects.toThrow('não começou')
  await expect(registrar('2026-02', 500)).rejects.toMatchObject({ tipo: 'conflito' })
  cobradas = ['2026-05']
  await expect(registrar('2026-04', 500)).rejects.toThrow('05/2026')
  await registrar('2026-06', 500)
})
test('impressora de valor fixo não tem leitura', async () => {
  instalacao = { ...instalacao, paginas: null }
  await expect(registrar('2026-04', 500)).rejects.toMatchObject({ tipo: 'conflito' })
})
test('impressora retirada ainda aceita leitura dos meses anteriores à saída', async () => {
  instalacao = { ...instalacao, retiradaEm: '2026-05-05', contadorFinal: 600 }
  await expect(registrar('2026-05', 600)).rejects.toMatchObject({ tipo: 'conflito' })
  await expect(registrar('2026-04', 601)).rejects.toMatchObject({ campo: 'contador' })
  await registrar('2026-04', 500)
})
test('instalação inexistente falha', async () => {
  const dados = { instalacaoId: 'x', competencia: '2026-04', contador: 1 }
  await expect(leituras.registrar(tecnico, dados)).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})
