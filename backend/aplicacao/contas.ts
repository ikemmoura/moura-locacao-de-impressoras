import type { Pagina } from '../../shared/contratos/respostas'
import { somarDias } from '../../shared/dominio/data'
import {
  DIAS_DE_ANTECEDENCIA,
  type CategoriaDespesa,
  type Conta,
  type DadosConta,
  type ResumoConta,
} from '../../shared/dominio/despesa'
import type { Pagamento } from '../../shared/dominio/pagamento'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { montarPagina, recorteDaPagina } from './paginacao'
import { exigirPermissao } from './permissao'
import type {
  FiltroSituacaoConta,
  GeradorDeId,
  RegistroAuditoria,
  Relogio,
  RepositorioContas,
} from './portas'

export class CasosDeUsoContas {
  constructor(
    private readonly contas: RepositorioContas,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(
    ator: Usuario,
    filtro: { busca?: string; situacao: FiltroSituacaoConta; categoria?: CategoriaDespesa; pagina: number },
  ): Promise<Pagina<ResumoConta>> {
    exigirPermissao(ator, 'despesas')
    const { pagina, busca, situacao, categoria } = filtro
    const recorte = recorteDaPagina(pagina, busca)
    return montarPagina(
      await this.contas.listar({ ...recorte, situacao, categoria, hoje: this.hoje() }),
      pagina,
    )
  }

  /** Contas atrasadas ou perto do vencimento. */
  async avisos(ator: Usuario): Promise<ResumoConta[]> {
    exigirPermissao(ator, 'despesas')
    return this.contas.abertasAte(somarDias(this.hoje(), DIAS_DE_ANTECEDENCIA))
  }

  async cadastrar(ator: Usuario, dados: DadosConta): Promise<Conta> {
    exigirPermissao(ator, 'despesas')
    const conta: Conta = {
      ...dados,
      id: this.novoId(),
      despesaFixaId: null,
      competencia: null,
      ajustada: true,
      status: 'aberta',
      pagamento: null,
      motivoCancelamento: null,
    }
    await this.contas.inserir(conta, auditoria(ator, 'criar', conta.id, conta))
    return conta
  }

  async alterar(ator: Usuario, id: string, dados: DadosConta): Promise<Conta> {
    return this.mudar(ator, id, 'alterar', ['aberta'], { ...dados, ajustada: true })
  }

  async pagar(ator: Usuario, id: string, pagamento: Pagamento): Promise<Conta> {
    if (pagamento.data > this.hoje())
      throw new ErroAplicacao('invalido', 'A data do pagamento não pode ser futura', 'data')
    return this.mudar(ator, id, 'pagar', ['aberta'], { status: 'paga', pagamento })
  }

  async reabrir(ator: Usuario, id: string): Promise<Conta> {
    return this.mudar(ator, id, 'reabrir', ['paga', 'cancelada'], {
      status: 'aberta',
      pagamento: null,
      motivoCancelamento: null,
    })
  }

  async cancelar(ator: Usuario, id: string, motivoCancelamento: string): Promise<Conta> {
    return this.mudar(ator, id, 'cancelar', ['aberta'], { status: 'cancelada', motivoCancelamento })
  }

  private async mudar(
    ator: Usuario,
    id: string,
    acao: RegistroAuditoria['acao'],
    exigidos: Conta['status'][],
    mudanca: Partial<Conta>,
  ): Promise<Conta> {
    exigirPermissao(ator, 'despesas')
    const antes = await this.contas.buscar(id)
    if (!antes) throw new ErroAplicacao('nao-encontrado', 'Conta não encontrada')
    if (!exigidos.includes(antes.status))
      throw new ErroAplicacao('conflito', `Só é possível ${acao} uma conta ${exigidos.join(' ou ')}`)
    const depois = { ...antes, ...mudanca }
    await this.contas.alterar(depois, auditoria(ator, acao, id, { antes, depois }))
    return depois
  }
}

function auditoria(
  ator: Usuario,
  acao: RegistroAuditoria['acao'],
  entidadeId: string,
  dados: unknown,
): RegistroAuditoria {
  return { usuarioId: ator.id, acao, entidade: 'conta', entidadeId, dados }
}
