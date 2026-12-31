import { beforeEach, describe, expect, test } from 'vitest'
import { esquemaCliente, type EntradaCliente } from '../../shared/contratos/cliente'
import { CasosDeUsoClientes } from './clientes'
import { ClientesEmMemoria, idsEmSequencia, usuarioCom } from './dubles'

const funcionario = usuarioCom('funcionario')
const dados = (parte: Partial<EntradaCliente> = {}) =>
  esquemaCliente.parse({ tipo: 'PJ', nome: 'Sol', ...parte })

let repositorio: ClientesEmMemoria
let clientes: CasosDeUsoClientes
let temContrato = false
beforeEach(() => {
  repositorio = new ClientesEmMemoria()
  clientes = new CasosDeUsoClientes(
    repositorio,
    { clienteTemContratoAtivo: async () => temContrato },
    idsEmSequencia(),
  )
})

test('listar traduz a página em recorte e repassa os filtros', async () => {
  const pagina = await clientes.listar({ busca: 'sol', ativo: true, pagina: 3 })
  expect(repositorio.filtros).toEqual([{ busca: 'sol', ativo: true, limite: 50, pular: 100 }])
  expect(pagina).toEqual({ itens: [], total: 0, pagina: 3, porPagina: 50 })
})

test('buscar um cliente que não existe falha', async () => {
  await expect(clientes.buscar('x')).rejects.toMatchObject({ tipo: 'nao-encontrado' })
})

describe('cadastrar', () => {
  test('grava o cliente e registra quem fez', async () => {
    const criado = await clientes.cadastrar(funcionario, dados({ contatos: [{ nome: 'Ana' }] }))
    expect(repositorio.itens).toEqual([criado])
    expect(repositorio.auditorias).toMatchObject([
      { usuarioId: funcionario.id, acao: 'criar', entidadeId: criado.id },
    ])
  })
  test('ignora ids de contato vindos de fora', async () => {
    const id = crypto.randomUUID()
    const criado = await clientes.cadastrar(funcionario, dados({ contatos: [{ id, nome: 'Ana' }] }))
    expect(criado.contatos[0]!.id).not.toBe(id)
  })
})

describe('alterar', () => {
  test('mantém o id dos contatos do próprio cliente e troca os demais', async () => {
    const antes = await clientes.cadastrar(funcionario, dados({ contatos: [{ nome: 'Ana' }] }))
    const ana = antes.contatos[0]!
    const depois = await clientes.alterar(funcionario, antes.id, {
      ...antes,
      contatos: [
        { ...ana, nome: 'Ana Maria' },
        { ...ana, nome: 'Cópia' },
        { ...ana, id: 'de-outro', nome: 'Beto' },
      ],
    })
    expect(depois.contatos[0]).toMatchObject({ id: ana.id, nome: 'Ana Maria' })
    expect(depois.contatos.map((c) => c.id)).not.toContain('de-outro')
    expect(new Set(depois.contatos.map((c) => c.id)).size).toBe(3)
    expect(repositorio.auditorias[1]).toMatchObject({ acao: 'alterar', dados: { antes, depois } })
  })
  test('cliente com contrato ativo não pode ser desativado', async () => {
    const cliente = await clientes.cadastrar(funcionario, dados())
    temContrato = true
    await expect(
      clientes.alterar(funcionario, cliente.id, { ...cliente, ativo: false }),
    ).rejects.toMatchObject({
      tipo: 'conflito',
    })
    temContrato = false
    expect(await clientes.alterar(funcionario, cliente.id, { ...cliente, ativo: false })).toMatchObject({
      ativo: false,
    })
  })
  test('cliente inexistente falha', async () => {
    await expect(clientes.alterar(funcionario, 'x', dados())).rejects.toMatchObject({
      tipo: 'nao-encontrado',
    })
  })
})

describe('importar', () => {
  test('grava só os novos e informa os repetidos', async () => {
    await clientes.cadastrar(funcionario, dados({ nome: 'Padaria São José' }))
    const resultado = await clientes.importar(funcionario, [
      dados({ nome: 'PADARIA SAO JOSE' }),
      dados({ nome: 'Lua' }),
    ])
    expect(resultado).toEqual({ inseridos: 1, repetidos: ['PADARIA SAO JOSE'] })
    expect(repositorio.auditorias[1]).toMatchObject({ acao: 'importar', entidadeId: null })
  })
  test('sem novidades não grava nada', async () => {
    await clientes.cadastrar(funcionario, dados())
    await clientes.importar(funcionario, [dados()])
    expect(repositorio.auditorias).toHaveLength(1)
  })
})
