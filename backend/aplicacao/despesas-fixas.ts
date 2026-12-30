import { competenciaDe } from '../../shared/dominio/data'
import {
  competenciasALancar,
  contaDaDespesa,
  sincronizarConta,
  vigenteEm,
  type Conta,
  type DadosDespesaFixa,
  type DespesaFixa,
} from '../../shared/dominio/despesa'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { exigirPermissao } from './permissao'
import type { GeradorDeId, Relogio, RepositorioDespesasFixas } from './portas'

export class CasosDeUsoDespesasFixas {
  constructor(
    private readonly despesas: RepositorioDespesasFixas,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  async listar(ator: Usuario): Promise<DespesaFixa[]> {
    exigirPermissao(ator, 'despesas')
    return this.despesas.listar()
  }

  /** Já lança as primeiras contas, sem esperar a rotina diária. */
  async cadastrar(ator: Usuario, dados: DadosDespesaFixa): Promise<DespesaFixa> {
    exigirPermissao(ator, 'despesas')
    const despesa = { ...dados, id: this.novoId() }
    const contas = competenciasALancar(this.hoje())
      .filter((c) => vigenteEm(despesa, c))
      .map((c) => contaDaDespesa(despesa, c, this.novoId()))
    await this.despesas.gravar(despesa, contas, {
      usuarioId: ator.id,
      acao: 'criar',
      entidade: 'despesa-fixa',
      entidadeId: despesa.id,
      dados: despesa,
    })
    return despesa
  }

  /** A mudança vale também para as contas já lançadas que ainda podem mudar. */
  async alterar(ator: Usuario, id: string, dados: DadosDespesaFixa): Promise<DespesaFixa> {
    exigirPermissao(ator, 'despesas')
    const antes = await this.despesas.buscar(id)
    if (!antes) throw new ErroAplicacao('nao-encontrado', 'Despesa fixa não encontrada')
    const depois = { ...dados, id }
    const hoje = this.hoje()
    const lancadas = await this.despesas.contasLancadas(id, competenciaDe(hoje))
    const contas = [
      ...lancadas.flatMap((c) => sincronizarConta(c, depois, hoje) ?? []),
      ...contasQueFaltam([depois], lancadas, hoje, this.novoId),
    ]
    await this.despesas.gravar(depois, contas, {
      usuarioId: ator.id,
      acao: 'alterar',
      entidade: 'despesa-fixa',
      entidadeId: id,
      dados: { antes, depois },
    })
    return depois
  }
}

/** Contas a vencer do mês atual e do próximo que ainda não foram lançadas. */
export function contasQueFaltam(
  despesas: DespesaFixa[],
  lancadas: Pick<Conta, 'despesaFixaId' | 'competencia'>[],
  hoje: string,
  novoId: GeradorDeId,
): Conta[] {
  const chave = (despesaId: string | null, competencia: string | null) => `${despesaId} ${competencia}`
  const existentes = new Set(lancadas.map((c) => chave(c.despesaFixaId, c.competencia)))
  return competenciasALancar(hoje).flatMap((competencia) =>
    despesas
      .filter((d) => vigenteEm(d, competencia) && !existentes.has(chave(d.id, competencia)))
      .map((d) => contaDaDespesa(d, competencia, novoId()))
      .filter((c) => c.vencimento >= hoje),
  )
}
