import type { Cobranca, CobrancaDetalhada, ContratoACobrar } from '../../shared/dominio/cobranca'
import type { Cliente } from '../../shared/dominio/cliente'
import type { ContratoDetalhado, Instalacao } from '../../shared/dominio/contrato'
import type { Impressora, StatusImpressora } from '../../shared/dominio/impressora'
import type { Leitura } from '../../shared/dominio/leitura'
import type { Papel, Usuario } from '../../shared/dominio/usuario'
import type {
  GeradorDeId,
  RegistroAuditoria,
  RepositorioClientes,
  RepositorioCobrancas,
  RepositorioContratos,
  RepositorioImpressoras,
  RepositorioLeituras,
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

export class ContratosEmMemoria implements RepositorioContratos {
  itens: ContratoDetalhado[] = []
  cobradas: string[] = []
  auditorias: RegistroAuditoria[] = []
  statusGravados: StatusImpressora[] = []
  listar = async () => ({ itens: [], total: 0 })
  buscar = async (id: string) => structuredClone(this.itens.find((c) => c.id === id))
  competenciasCobradas = async () => this.cobradas
  clienteTemContratoAtivo = async (id: string) => this.itens.some((c) => c.clienteId === id && !c.encerradoEm)
  impressoraEstaInstalada = async (id: string) =>
    this.itens.some((c) => c.instalacoes.some((i) => i.impressoraId === id && !i.retiradaEm))
  inserir: RepositorioContratos['inserir'] = async (contrato, auditoria) => {
    this.itens.push({ ...contrato, numero: this.itens.length + 1, clienteNome: 'Sol', instalacoes: [] })
    this.auditorias.push(auditoria)
  }
  alterar: RepositorioContratos['alterar'] = async (contrato, instalacoes, auditoria) => {
    Object.assign(
      this.itens.find((c) => c.id === contrato.id)!,
      contrato,
    )
    instalacoes.forEach((i) => this.trocar(i))
    this.auditorias.push(auditoria)
  }
  gravarInstalacao: RepositorioContratos['gravarInstalacao'] = async (instalacao, status, auditoria) => {
    this.trocar(instalacao)
    this.statusGravados.push(status)
    this.auditorias.push(auditoria)
  }
  private trocar(instalacao: Instalacao) {
    const contrato = this.itens.find((c) => c.id === instalacao.contratoId)!
    const outras = contrato.instalacoes.filter((i) => i.id !== instalacao.id)
    contrato.instalacoes = [...outras, { ...instalacao, impressora: 'HP', numeroSerie: 'S1', local: null }]
  }
}

export class LeiturasEmMemoria implements RepositorioLeituras {
  leituras: Leitura[] = []
  auditorias: RegistroAuditoria[] = []
  constructor(private readonly instalacoes: () => Instalacao[] = () => []) {}
  doMes = async () => []
  daInstalacao = async (id: string) => {
    const instalacao = this.instalacoes().find((i) => i.id === id)
    return instalacao && { instalacao, leituras: this.leituras.filter((l) => l.instalacaoId === id) }
  }
  gravar = async (leitura: Leitura, auditoria: RegistroAuditoria) => {
    this.leituras = [...this.leituras.filter((l) => l.id !== leitura.id), leitura]
    this.auditorias.push(auditoria)
  }
}

export class CobrancasEmMemoria implements RepositorioCobrancas {
  itens: CobrancaDetalhada[] = []
  aCobrar: ContratoACobrar[] = []
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: this.itens, total: this.itens.length }
  }
  buscar = async (id: string) => this.itens.find((c) => c.id === id)
  contratosACobrar = async () => this.aCobrar
  totais = async () => ({ aReceberCentavos: 1, atrasadoCentavos: 2, recebidoCentavos: 3 })
  inserir = async (novas: Cobranca[], auditoria: RegistroAuditoria) => {
    this.itens.push(...novas.map((c) => ({ ...c, contratoNumero: 1, clienteNome: 'Sol' })))
    this.auditorias.push(auditoria)
  }
  alterar = async (cobranca: Cobranca, auditoria: RegistroAuditoria) => {
    this.itens = this.itens.map((c) => (c.id === cobranca.id ? { ...c, ...cobranca } : c))
    this.auditorias.push(auditoria)
  }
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
