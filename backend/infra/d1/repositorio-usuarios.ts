import { asc, eq, sql } from 'drizzle-orm'
import type { Usuario } from '../../../shared/dominio/usuario'
import { ErroAplicacao } from '../../aplicacao/erros'
import type { RegistroAuditoria, RepositorioUsuarios } from '../../aplicacao/portas'
import type { Banco } from './banco'
import { usuarios } from './tabelas'

const EMAIL_REPETIDO = new ErroAplicacao('conflito', 'Já existe um usuário com este e-mail', 'email')

const colunas = {
  id: usuarios.id,
  email: usuarios.email,
  nome: usuarios.nome,
  papel: usuarios.papel,
  ativo: usuarios.ativo,
}

export class RepositorioUsuariosD1 implements RepositorioUsuarios {
  constructor(private readonly banco: Banco) {}

  listar(): Promise<Usuario[]> {
    return this.banco.consultas.select(colunas).from(usuarios).orderBy(asc(usuarios.nome)).all()
  }

  buscar(id: string): Promise<Usuario | undefined> {
    return this.banco.consultas.select(colunas).from(usuarios).where(eq(usuarios.id, id)).get()
  }

  buscarPorEmail(email: string): Promise<Usuario | undefined> {
    return this.banco.consultas.select(colunas).from(usuarios).where(eq(usuarios.email, email)).get()
  }

  async inserirSeForOPrimeiro(u: Usuario) {
    await this.banco.consultas.run(sql`
      INSERT INTO usuarios (id, email, nome, papel, ativo)
      SELECT ${u.id}, ${u.email}, ${u.nome}, ${u.papel}, ${Number(u.ativo)}
      WHERE NOT EXISTS (SELECT 1 FROM usuarios)`)
  }

  async inserir(usuario: Usuario, auditoria: RegistroAuditoria) {
    await this.banco.gravar(
      [this.banco.consultas.insert(usuarios).values(usuario)],
      auditoria,
      EMAIL_REPETIDO,
    )
  }

  async alterar({ id, ...campos }: Usuario, auditoria: RegistroAuditoria) {
    const atualizar = this.banco.consultas.update(usuarios).set(campos).where(eq(usuarios.id, id))
    await this.banco.gravar([atualizar], auditoria, EMAIL_REPETIDO)
  }
}
