import type { Cliente } from '../../shared/dominio/cliente'
import type { Impressora } from '../../shared/dominio/impressora'
import type { Papel, Usuario } from '../../shared/dominio/usuario'
import type {
  GeradorDeId,
  RegistroAuditoria,
  RepositorioClientes,
  RepositorioImpressoras,
  RepositorioUsuarios,
} from './portas'

// Implementações em memória das portas, usadas só nos testes unitários.

class EmMemoria<T extends { id: string }> {
  readonly auditorias: RegistroAuditoria[] = []
  readonly filtros: unknown[] = []
  constructor(public itens: T[] = []) {}

  async buscar(id: string) {
    return this.itens.find((i) => i.id === id)
  }
  async alterar(item: T, auditoria: RegistroAuditoria) {
    this.itens = this.itens.map((i) => (i.id === item.id ? item : i))
    this.auditorias.push(auditoria)
  }
  protected guardar(novos: T[], auditoria: RegistroAuditoria) {
    this.itens.push(...novos)
    this.auditorias.push(auditoria)
  }
  protected recortar(filtro: { limite: number; pular: number }) {
    this.filtros.push(filtro)
    return { itens: this.itens.slice(filtro.pular, filtro.pular + filtro.limite), total: this.itens.length }
  }
}

export class ClientesEmMemoria extends EmMemoria<Cliente> implements RepositorioClientes {
  listar = async (filtro: Parameters<RepositorioClientes['listar']>[0]) => this.recortar(filtro)
  identificacoes = async () => this.itens
  contarAtivos = async () => this.itens.filter((c) => c.ativo).length
  inserir = async (novos: Cliente[], auditoria: RegistroAuditoria) => this.guardar(novos, auditoria)
}

export class ImpressorasEmMemoria extends EmMemoria<Impressora> implements RepositorioImpressoras {
  listar = async (filtro: Parameters<RepositorioImpressoras['listar']>[0]) => this.recortar(filtro)
  numerosDeSerie = async () => this.itens.map((i) => i.numeroSerie)
  contarPorStatus = async () => {
    const contagem = { disponivel: 0, locada: 0, manutencao: 0, baixada: 0 }
    for (const { status } of this.itens) contagem[status]++
    return contagem
  }
  inserir = async (novas: Impressora[], auditoria: RegistroAuditoria) => this.guardar(novas, auditoria)
}

export class UsuariosEmMemoria extends EmMemoria<Usuario> implements RepositorioUsuarios {
  listar = async () => this.itens
  buscarPorEmail = async (email: string) => this.itens.find((u) => u.email === email)
  inserirSeForOPrimeiro = async (usuario: Usuario) => {
    if (!this.itens.length) this.itens.push(usuario)
  }
  inserir = async (usuario: Usuario, auditoria: RegistroAuditoria) => this.guardar([usuario], auditoria)
}

export function idsEmSequencia(): GeradorDeId {
  let ultimo = 0
  return () => `id-${++ultimo}`
}

export const usuarioCom = (papel: Papel): Usuario => ({
  id: `usuario-${papel}`,
  email: `${papel}@x.com`,
  nome: papel,
  papel,
  ativo: true,
})
