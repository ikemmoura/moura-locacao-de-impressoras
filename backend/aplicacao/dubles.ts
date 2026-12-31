import type {
  Cobranca,
  CobrancaDetalhada,
  ContratoACobrar,
  NovaCobranca,
} from '../../shared/dominio/cobranca'
import type { Cliente } from '../../shared/dominio/cliente'
import type { ContratoDetalhado, Instalacao } from '../../shared/dominio/contrato'
import type { Impressora } from '../../shared/dominio/impressora'
import type { Conta, DespesaFixa, ResumoConta } from '../../shared/dominio/despesa'
import { estaAcabando, type Movimento, type Produto } from '../../shared/dominio/estoque'
import type { Leitura, LeituraDoMes } from '../../shared/dominio/leitura'
import type { Modelo, ModeloCadastrado } from '../../shared/dominio/modelo'
import { emAndamento, type Ordem } from '../../shared/dominio/ordem'
import type { Venda } from '../../shared/dominio/venda'
import type { Papel, Usuario } from '../../shared/dominio/usuario'
import type {
  GeradorDeId,
  RegistroAuditoria,
  RepositorioClientes,
  AlteracaoDeCobranca,
  RepositorioCobrancas,
  RepositorioContas,
  RepositorioContratos,
  RepositorioDespesasFixas,
  RepositorioEstoque,
  RepositorioImpressoras,
  RepositorioLeituras,
  RepositorioModelos,
  RepositorioOrdens,
  RepositorioUsuarios,
  RepositorioVendas,
  Efeitos,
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

export class ImpressorasEmMemoria implements RepositorioImpressoras {
  constructor(public itens: Impressora[] = []) {}
  buscarPorSeries = async (series: string[]) => this.itens.filter((i) => series.includes(i.numeroSerie))
  seriesLivres = async (modeloId: string) =>
    this.itens.filter((i) => i.modeloId === modeloId).map((i) => i.numeroSerie)
}

/** `locadas`: quantas de cada modelo estão em contratos. */
export class ModelosEmMemoria implements RepositorioModelos {
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  constructor(
    public itens: ModeloCadastrado[] = [],
    private readonly locadas = () => 0,
  ) {}
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: this.itens.map(this.contar), total: this.itens.length }
  }
  buscar = async (id: string) => this.itens.filter((m) => m.id === id).map(this.contar)[0]
  buscarVarios = async (ids: string[]) => this.itens.filter((m) => ids.includes(m.id)).map(this.contar)
  nomes = async () => this.itens
  totais = async () => ({ disponiveis: 0, locadas: this.locadas() })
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
    locadas: this.locadas(),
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
  /** Máquinas que ganharam número de série ao instalar. */
  novas: Impressora[] = []
  listar = async () => ({ itens: [], total: 0 })
  buscar = async (id: string) => structuredClone(this.itens.find((c) => c.id === id))
  competenciasCobradas = async () => this.cobradas
  clienteTemContratoAtivo = async (id: string) => this.itens.some((c) => c.clienteId === id && !c.encerradoEm)
  impressorasInstaladas = async (ids: string[]) =>
    this.itens
      .flatMap((c) => c.instalacoes)
      .filter((i) => ids.includes(i.impressoraId) && !i.retiradaEm)
      .map((i) => i.impressoraId)
  inserir: RepositorioContratos['inserir'] = async (contrato, instalacoes, auditoria) => {
    this.itens.push({ ...contrato, numero: this.itens.length + 1, clienteNome: 'Sol', instalacoes: [] })
    for (const { instalacao, nova } of instalacoes) {
      if (nova) this.novas.push(nova)
      this.trocar(instalacao)
    }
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
  gravarInstalacao: RepositorioContratos['gravarInstalacao'] = async (instalacao, auditoria, nova) => {
    if (nova) this.novas.push(nova)
    this.trocar(instalacao)
    this.auditorias.push(auditoria)
  }
  private trocar(instalacao: Instalacao) {
    const contrato = this.itens.find((c) => c.id === instalacao.contratoId)!
    const outras = contrato.instalacoes.filter((i) => i.id !== instalacao.id)
    contrato.instalacoes = [...outras, { ...instalacao, impressora: 'HP', numeroSerie: 'S1' }]
  }
}

export class LeiturasEmMemoria implements RepositorioLeituras {
  leituras: Leitura[] = []
  lista: LeituraDoMes[] = []
  auditorias: RegistroAuditoria[] = []
  constructor(private readonly instalacoes: () => Instalacao[] = () => []) {}
  doMes = async () => this.lista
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
  validasDoMes = async (competencia: string) =>
    this.itens.filter((c) => c.competencia === competencia && c.status !== 'cancelada')
  totais = async () => ({ aReceberCentavos: 1, atrasadoCentavos: 2, recebidoCentavos: 3 })
  inserir = async (novas: NovaCobranca[], auditoria: RegistroAuditoria) => {
    this.itens.push(
      ...novas.map((c) => ({
        ...c,
        contratoNumero: 1,
        ordemNumero: null,
        vendaNumero: null,
        clienteNome: 'Sol',
      })),
    )
    this.auditorias.push(auditoria)
  }
  alterar = async (cobranca: AlteracaoDeCobranca, auditoria: RegistroAuditoria) => {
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

export class EstoqueEmMemoria implements RepositorioEstoque {
  itens: Produto[] = []
  registrados: Movimento[] = []
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: this.itens, total: this.itens.length }
  }
  buscar = async (id: string) => this.itens.find((p) => p.id === id)
  buscarVarios = async (ids: string[]) => this.itens.filter((p) => ids.includes(p.id))
  contarAcabando = async () => this.itens.filter(estaAcabando).length
  ultimosMovimentos = async (id: string) => this.registrados.filter((m) => m.produtoId === id).toReversed()
  inserir = async (produto: Produto, inicial: Movimento | null, auditoria: RegistroAuditoria) => {
    this.itens.push(produto)
    this.registrar(inicial, auditoria)
  }
  alterar = async (produto: Produto, correcao: Movimento | null, auditoria: RegistroAuditoria) => {
    this.itens = this.itens.map((p) => (p.id === produto.id ? produto : p))
    this.registrar(correcao, auditoria)
  }
  movimentar = async (movimento: Movimento, auditoria: RegistroAuditoria) => {
    this.aplicar([movimento])
    this.auditorias.push(auditoria)
  }
  aplicar(movimentos: Movimento[]) {
    for (const { produtoId, quantidade } of movimentos)
      this.itens = this.itens.map((p) => (p.id === produtoId ? { ...p, saldo: p.saldo + quantidade } : p))
    this.registrados.push(...movimentos)
  }
  excluir = async (id: string, auditoria: RegistroAuditoria) => {
    this.itens = this.itens.filter((p) => p.id !== id)
    this.registrar(null, auditoria)
  }
  private registrar(movimento: Movimento | null, auditoria: RegistroAuditoria) {
    if (movimento) this.registrados.push(movimento)
    this.auditorias.push(auditoria)
  }
}

async function aplicarEfeitos(
  estoque: EstoqueEmMemoria,
  cobrancas: CobrancasEmMemoria,
  { movimentos = [], novasCobrancas = [], cobrancasCanceladas = [] }: Efeitos,
  auditoria: RegistroAuditoria,
) {
  estoque.aplicar(movimentos)
  if (novasCobrancas.length) await cobrancas.inserir(novasCobrancas, auditoria)
  for (const c of cobrancasCanceladas) await cobrancas.alterar(c, auditoria)
}

export class OrdensEmMemoria implements RepositorioOrdens {
  itens: Ordem[] = []
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  constructor(
    private readonly estoque: EstoqueEmMemoria,
    private readonly cobrancas: CobrancasEmMemoria,
  ) {}
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: [], total: 0 }
  }
  buscar = async (id: string) => {
    const ordem = this.itens.find((o) => o.id === id)
    const cobranca = this.cobrancas.itens.find((c) => c.ordemId === id && c.status !== 'cancelada') ?? null
    const cliente = { nome: 'Sol', documento: null, telefone: null, enderecos: [] }
    return ordem && { ...ordem, cliente, cobranca }
  }
  contarEmAndamento = async () => this.itens.filter(emAndamento).length
  inserir: RepositorioOrdens['inserir'] = async (ordem, auditoria) => {
    this.itens.push({ ...ordem, numero: this.itens.length + 1 })
    this.auditorias.push(auditoria)
  }
  alterar: RepositorioOrdens['alterar'] = async (ordem, efeitos, auditoria) => {
    this.itens = this.itens.map((o) => (o.id === ordem.id ? { ...ordem, versao: ordem.versao + 1 } : o))
    await aplicarEfeitos(this.estoque, this.cobrancas, efeitos, auditoria)
    this.auditorias.push(auditoria)
  }
}

export class VendasEmMemoria implements RepositorioVendas {
  itens: Venda[] = []
  auditorias: RegistroAuditoria[] = []
  filtros: unknown[] = []
  constructor(
    private readonly estoque: EstoqueEmMemoria,
    private readonly cobrancas: CobrancasEmMemoria,
  ) {}
  listar = async (filtro: unknown) => {
    this.filtros.push(filtro)
    return { itens: [], total: 0 }
  }
  buscar = async (id: string) => {
    const venda = this.itens.find((v) => v.id === id)
    const cobrancas = this.cobrancas.itens.filter((c) => c.vendaId === id && c.status !== 'cancelada')
    return venda && { ...venda, cliente: null, cobrancas }
  }
  proximoNumero = async () => this.itens.length + 1
  inserir: RepositorioVendas['inserir'] = async (venda, efeitos, auditoria) => {
    this.itens.push(venda)
    await aplicarEfeitos(this.estoque, this.cobrancas, efeitos, auditoria)
    this.auditorias.push(auditoria)
  }
  alterar: RepositorioVendas['alterar'] = async (venda, efeitos, auditoria) => {
    this.itens = this.itens.map((v) => (v.id === venda.id ? venda : v))
    await aplicarEfeitos(this.estoque, this.cobrancas, efeitos, auditoria)
    this.auditorias.push(auditoria)
  }
}
