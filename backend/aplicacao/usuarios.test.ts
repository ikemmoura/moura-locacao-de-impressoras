import { describe, expect, test } from 'vitest'
import { idsEmSequencia, UsuariosEmMemoria, usuarioCom } from './dubles'
import { CasosDeUsoUsuarios } from './usuarios'

const admin = usuarioCom('admin')
const funcionario = usuarioCom('funcionario')
function montar(existentes = [admin, funcionario], adminInicial?: string) {
  const repositorio = new UsuariosEmMemoria([...existentes])
  return { repositorio, usuarios: new CasosDeUsoUsuarios(repositorio, idsEmSequencia(), adminInicial) }
}

describe('entrar', () => {
  test('reconhece o usuário sem diferenciar maiúsculas', async () => {
    expect(await montar().usuarios.entrar('ADMIN@x.com')).toEqual(admin)
  })
  test('cria o administrador inicial com o sistema vazio', async () => {
    const { usuarios } = montar([], 'Dono@x.com')
    expect(await usuarios.entrar('dono@x.com')).toMatchObject({ papel: 'admin', nome: 'dono' })
  })
  test('não cria administrador se já houver usuários', async () => {
    const { usuarios, repositorio } = montar([funcionario], 'dono@x.com')
    await expect(usuarios.entrar('dono@x.com')).rejects.toMatchObject({ tipo: 'sem-permissao' })
    expect(repositorio.itens).toEqual([funcionario])
  })
  test('recusa desconhecidos e bloqueados', async () => {
    const { usuarios } = montar([{ ...funcionario, ativo: false }])
    await expect(usuarios.entrar('outro@x.com')).rejects.toMatchObject({ tipo: 'sem-permissao' })
    await expect(usuarios.entrar(funcionario.email)).rejects.toMatchObject({ tipo: 'sem-permissao' })
  })
})

test('só administrador gerencia usuários', async () => {
  const { usuarios } = montar()
  for (const tentativa of [
    usuarios.listar(funcionario),
    usuarios.cadastrar(funcionario, funcionario),
    usuarios.alterar(funcionario, funcionario.id, { ...funcionario, papel: 'admin' }),
  ])
    await expect(tentativa).rejects.toMatchObject({ tipo: 'sem-permissao' })
})
test('cadastra e altera com auditoria', async () => {
  const { usuarios, repositorio } = montar()
  const novo = await usuarios.cadastrar(admin, {
    email: 'n@x.com',
    nome: 'N',
    papel: 'funcionario',
    ativo: true,
  })
  await usuarios.alterar(admin, novo.id, { ...novo, papel: 'admin' })
  expect((await usuarios.listar(admin)).at(-1)).toMatchObject({ email: 'n@x.com', papel: 'admin' })
  expect(repositorio.auditorias.map((a) => a.acao)).toEqual(['criar', 'alterar'])
})
test('administrador muda o próprio nome, mas não o próprio acesso', async () => {
  const { usuarios } = montar()
  expect(await usuarios.alterar(admin, admin.id, { ...admin, nome: 'Novo' })).toMatchObject({ nome: 'Novo' })
  await expect(usuarios.alterar(admin, admin.id, { ...admin, ativo: false })).rejects.toMatchObject({
    tipo: 'invalido',
  })
})
test('alterar usuário inexistente falha', async () => {
  await expect(montar().usuarios.alterar(admin, 'x', funcionario)).rejects.toMatchObject({
    tipo: 'nao-encontrado',
  })
})
