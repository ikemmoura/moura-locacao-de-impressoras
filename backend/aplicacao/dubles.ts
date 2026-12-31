import type {
  Cobranca,
  CobrancaDetalhada,
  ContratoACobrar,
  NovaCobranca,
} from '../../shared/dominio/cobranca'
import type { Cliente } from '../../shared/dominio/cliente'
import type { ContratoDetalhado, Instalacao } from '../../shared/dominio/contrato'
import type { Impressora, StatusImpressora } from '../../shared/dominio/impressora'
import type { Conta, DespesaFixa, ResumoConta } from '../../shared/dominio/despesa'
import { estaAcabando, type Movimento, type Produto } from '../../shared/dominio/estoque'
import type { Leitura } from '../../shared/dominio/leitura'
import { custoTotal, type Manutencao, type ManutencaoDetalhada } from '../../shared/dominio/manutencao'
import type { Modelo, ModeloCadastrado } from '../../shared/dominio/modelo'
import type { Papel, Usuario } from '../../shared/dominio/usuario'
import type {
  GeradorDeId,
  RegistroAuditoria,
  RepositorioClientes,
  RepositorioCobrancas,
  RepositorioContas,
  RepositorioContratos,
  RepositorioDespesasFixas,
  RepositorioEstoque,
  RepositorioImpressoras,
  RepositorioLeituras,
  RepositorioManutencoes,
  RepositorioModelos,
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

const contarStatus = (impressoras: Impressora[]) => {
  const contagem = { disponivel: 0, locada: 0, manutencao: 0, baixada: 0 }
  for (const { status } of impressoras) contagem[status]++
  return contagem
}

export class ImpressorasEmMemoria extends EmMemoria<Impressora> implements RepositorioImpressoras {
  listar = async (filtro: Parameters<RepositorioImpressoras['listar']>[0]) => this.recortar(filtro)
  buscarPorSerie = async (serie: string) => this.itens.find((i) => i.numeroSerie === serie)
  contarPorStatus = async () => contarStatus(this.itens)
  inserir = async (nova: Impressora, auditoria: RegistroAuditoria) => this.guardar([nova], auditoria)
}

/** A contagem vem das impressoras, como no banco. */
export class ModelosEmMemoria implements RepositorioModelos {
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  constructor(
    private readonly impressoras: ImpressorasEmMemoria,
    public itens: ModeloCadastrado[] = [],
  ) {}
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: this.itens.map(this.contar), total: this.itens.length }
  }
  buscar = async (id: string) => this.itens.filter((m) => m.id === id).map(this.contar)[0]
  nomes = async () => this.itens
  inserir = async (novos: ModeloCadastrado[], auditoria: RegistroAuditoria) => {
    this.itens.push(...novos)
    this.auditorias.push(auditoria)
  }
  alterar = async (modelo: ModeloCadastrado, auditoria: RegistroAuditoria) => {
    this.itens = this.itens.map((m) => (m.id === modelo.id ? modelo : m))
    this.auditorias.push(auditoria)
  }
  private contar = (modelo: ModeloCadastrado): Modelo => ({
    ...modelo,
    contagem: contarStatus(this.impressoras.itens.filter((i) => i.modeloId === modelo.id)),
  })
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
  /** Máquinas que ganharam número de série ao instalar. */
  novas: Impressora[] = []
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
  gravarInstalacao: RepositorioContratos['gravarInstalacao'] = async (
    instalacao,
    status,
    auditoria,
    nova,
  ) => {
    if (nova) this.novas.push(nova)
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
  inserir = async (novas: NovaCobranca[], auditoria: RegistroAuditoria) => {
    this.itens.push(...novas.map((c) => ({ ...c, contratoNumero: 1, clienteNome: 'Sol' })))
    this.auditorias.push(auditoria)
  }
  alterar = async (cobranca: Cobranca, auditoria: RegistroAuditoria) => {
    this.itens = this.itens.map((c) => (c.id === cobranca.id ? { ...c, ...cobranca } : c))
    this.auditorias.push(auditoria)
  }
}

/** As duas partes de despesas usam as mesmas contas, como no banco. */
export class ContasEmMemoria implements RepositorioContas {
  itens: Conta[] = []
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: this.itens.map(semPrevisao), total: this.itens.length }
  }
  abertasAte = async (data: string) =>
    this.itens.filter((c) => c.status === 'aberta' && c.vencimento <= data).map(semPrevisao)
  buscar = async (id: string) => this.itens.find((c) => c.id === id)
  totais = async () => ({ aPagarCentavos: 4, atrasadoCentavos: 5, pagoCentavos: 6 })
  inserir = async (conta: Conta, auditoria: RegistroAuditoria) => this.gravar([conta], auditoria)
  alterar = async (conta: Conta, auditoria: RegistroAuditoria) => this.gravar([conta], auditoria)
  gravar(contas: Conta[], auditoria: RegistroAuditoria) {
    const ids = contas.map((c) => c.id)
    this.itens = [...this.itens.filter((c) => !ids.includes(c.id)), ...contas]
    this.auditorias.push(auditoria)
  }
}
const semPrevisao = (conta: Conta): ResumoConta => ({ ...conta, prevista: false })

export class DespesasFixasEmMemoria implements RepositorioDespesasFixas {
  itens: DespesaFixa[] = []
  constructor(private readonly contas: ContasEmMemoria) {}
  listar = async () => this.itens
  buscar = async (id: string) => this.itens.find((d) => d.id === id)
  contasLancadas = async (id: string, desde: string) =>
    this.contas.itens.filter((c) => c.despesaFixaId === id && c.competencia! >= desde)
  lancadasDesde = async (desde: string) =>
    this.contas.itens.filter((c) => c.competencia && c.competencia >= desde)
  gravar = async (despesa: DespesaFixa, contas: Conta[], auditoria: RegistroAuditoria) => {
    this.itens = [...this.itens.filter((d) => d.id !== despesa.id), despesa]
    this.contas.gravar(contas, auditoria)
  }
  lancar = async (contas: Conta[], auditoria: RegistroAuditoria) => this.contas.gravar(contas, auditoria)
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

export class EstoqueEmMemoria extends EmMemoria<Produto> implements RepositorioEstoque {
  registrados: Movimento[] = []
  listar = async (filtro: Parameters<RepositorioEstoque['listar']>[0]) => this.recortar(filtro)
  contarAcabando = async () => this.itens.filter(estaAcabando).length
  inserir = async (produto: Produto, auditoria: RegistroAuditoria) => this.guardar([produto], auditoria)
  movimentos = async (id: string) => {
    const itens = this.registrados
      .filter((m) => m.produtoId === id)
      .map((m) => ({ ...m, impressora: null, manutencaoNumero: null, devolvido: this.foiDevolvido(m) }))
    return { itens, total: itens.length }
  }
  buscarMovimento = async (id: string) => this.registrados.find((m) => m.id === id)
  movimentar = async (movimento: Movimento, custoCentavos: number, auditoria: RegistroAuditoria) => {
    this.registrados.push(movimento)
    const produto = this.itens.find((p) => p.id === movimento.produtoId)!
    await this.alterar({ ...produto, saldo: produto.saldo + movimento.quantidade, custoCentavos }, auditoria)
  }
  foiDevolvido = ({ id }: Movimento) => this.registrados.some((m) => m.devolucaoDe === id)
}

/** As peças vêm dos movimentos de estoque e o status vai para as impressoras, como no banco. */
export class ManutencoesEmMemoria implements RepositorioManutencoes {
  itens: Manutencao[] = []
  instaladas: Record<string, string> = {}
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  constructor(
    private readonly impressoras: ImpressorasEmMemoria,
    private readonly estoque: EstoqueEmMemoria,
  ) {}
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: [], total: 0 }
  }
  buscar = async (id: string) => this.itens.find((m) => m.id === id)
  detalhar = async (id: string): Promise<ManutencaoDetalhada | undefined> => {
    const manutencao = await this.buscar(id)
    if (!manutencao) return undefined
    const pecas = this.estoque.registrados
      .filter((m) => m.manutencaoId === id && m.tipo === 'saida' && !this.estoque.foiDevolvido(m))
      .map((m) => ({ ...m, movimentoId: m.id, produto: m.produtoId, quantidade: -m.quantidade }))
    const custoPecasCentavos = pecas.reduce((total, p) => total + p.quantidade * p.custoCentavos, 0)
    return {
      ...manutencao,
      impressora: 'HP',
      numeroSerie: 'S1',
      clienteNome: null,
      local: null,
      setor: null,
      custoPecasCentavos,
      statusImpressora: (await this.impressoras.buscar(manutencao.impressoraId))!.status,
      pecas,
      custoDaImpressoraCentavos: custoTotal({ conclusao: manutencao.conclusao, custoPecasCentavos }),
    }
  }
  contarAbertas = async () => this.itens.filter((m) => m.status === 'aberta').length
  instalacaoAtual = async (impressoraId: string) => this.instaladas[impressoraId]
  inserir: RepositorioManutencoes['inserir'] = async (nova, status, auditoria) =>
    this.gravar({ ...nova, numero: this.itens.length + 1 }, status, auditoria)
  alterar: RepositorioManutencoes['alterar'] = async (manutencao, status, auditoria) =>
    this.gravar(manutencao, status, auditoria)
  private gravar(manutencao: Manutencao, status: StatusImpressora, auditoria: RegistroAuditoria) {
    this.itens = [...this.itens.filter((m) => m.id !== manutencao.id), manutencao]
    this.impressoras.itens = this.impressoras.itens.map((i) =>
      i.id === manutencao.impressoraId ? { ...i, status } : i,
    )
    this.auditorias.push(auditoria)
  }
}
