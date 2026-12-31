import type { ResumoPainel } from '../../shared/contratos/respostas'
import { podeEditar, type Usuario } from '../../shared/dominio/usuario'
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
    const [clientesAtivos, impressoras, produtosAcabando, ordensEmAndamento, financeiro, despesas] =
      await Promise.all([
        this.clientes.contarAtivos(),
        this.modelos.totais(),
        this.estoque.contarAcabando(),
        this.ordens.contarEmAndamento(),
        podeEditar(ator.papel, 'cobrancas') ? this.cobrancas.totais(this.hoje()) : undefined,
        podeEditar(ator.papel, 'despesas') ? this.contas.totais(this.hoje()) : undefined,
      ])
    return { clientesAtivos, impressoras, produtosAcabando, ordensEmAndamento, financeiro, despesas }
  }
}
