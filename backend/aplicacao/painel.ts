import type { ResumoPainel } from '../../shared/contratos/respostas'
import { podeEditar, type Usuario } from '../../shared/dominio/usuario'
import type {
  Relogio,
  RepositorioClientes,
  RepositorioCobrancas,
  RepositorioContas,
  RepositorioEstoque,
  RepositorioImpressoras,
  RepositorioManutencoes,
} from './portas'

export class CasosDeUsoPainel {
  constructor(
    private readonly clientes: Pick<RepositorioClientes, 'contarAtivos'>,
    private readonly impressoras: Pick<RepositorioImpressoras, 'contarPorStatus'>,
    private readonly cobrancas: Pick<RepositorioCobrancas, 'totais'>,
    private readonly contas: Pick<RepositorioContas, 'totais'>,
    private readonly manutencoes: Pick<RepositorioManutencoes, 'contarAbertas'>,
    private readonly estoque: Pick<RepositorioEstoque, 'contarAcabando'>,
    private readonly hoje: Relogio,
  ) {}

  async resumir(ator: Usuario): Promise<ResumoPainel> {
    const [clientesAtivos, impressoras, manutencoesAbertas, produtosAcabando, financeiro, despesas] =
      await Promise.all([
        this.clientes.contarAtivos(),
        this.impressoras.contarPorStatus(),
        this.manutencoes.contarAbertas(),
        this.estoque.contarAcabando(),
        podeEditar(ator.papel, 'cobrancas') ? this.cobrancas.totais(this.hoje()) : undefined,
        podeEditar(ator.papel, 'despesas') ? this.contas.totais(this.hoje()) : undefined,
      ])
    return { clientesAtivos, impressoras, manutencoesAbertas, produtosAcabando, financeiro, despesas }
  }
}
