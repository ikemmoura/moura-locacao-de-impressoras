import type { ResumoPainel } from '../../shared/contratos/respostas'
import { podeUsar, type Usuario } from '../../shared/dominio/usuario'
import type {
  Relogio,
  RepositorioClientes,
  RepositorioCobrancas,
  RepositorioContas,
  RepositorioEstoque,
  RepositorioModelos,
  RepositorioOrdens,
} from './portas'

export class CasosDeUsoPainel {
  constructor(
    private readonly clientes: Pick<RepositorioClientes, 'contarAtivos'>,
    private readonly modelos: Pick<RepositorioModelos, 'totais'>,
    private readonly cobrancas: Pick<RepositorioCobrancas, 'totais'>,
    private readonly contas: Pick<RepositorioContas, 'totais'>,
    private readonly estoque: Pick<RepositorioEstoque, 'contarAcabando'>,
    private readonly ordens: Pick<RepositorioOrdens, 'contarEmAndamento'>,
    private readonly hoje: Relogio,
  ) {}

  async resumir(ator: Usuario): Promise<ResumoPainel> {
    const veFaturamento = podeUsar(ator.papel, 'faturamento')
    const [clientesAtivos, impressoras, produtosAcabando, ordensEmAndamento, financeiro, despesas] =
      await Promise.all([
        this.clientes.contarAtivos(),
        this.modelos.totais(),
        this.estoque.contarAcabando(),
        this.ordens.contarEmAndamento(),
        veFaturamento ? this.cobrancas.totais(this.hoje()) : undefined,
        veFaturamento ? this.contas.totais(this.hoje()) : undefined,
      ])
    return { clientesAtivos, impressoras, produtosAcabando, ordensEmAndamento, financeiro, despesas }
  }
}
