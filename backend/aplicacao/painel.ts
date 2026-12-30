import type { ResumoPainel } from '../../shared/contratos/respostas'
import { podeEditar, type Usuario } from '../../shared/dominio/usuario'
import type { Relogio, RepositorioClientes, RepositorioCobrancas, RepositorioImpressoras } from './portas'

export class CasosDeUsoPainel {
  constructor(
    private readonly clientes: Pick<RepositorioClientes, 'contarAtivos'>,
    private readonly impressoras: Pick<RepositorioImpressoras, 'contarPorStatus'>,
    private readonly cobrancas: Pick<RepositorioCobrancas, 'totais'>,
    private readonly hoje: Relogio,
  ) {}

  async resumir(ator: Usuario): Promise<ResumoPainel> {
    const [clientesAtivos, impressoras, financeiro] = await Promise.all([
      this.clientes.contarAtivos(),
      this.impressoras.contarPorStatus(),
      podeEditar(ator.papel, 'cobrancas') ? this.cobrancas.totais(this.hoje()) : undefined,
    ])
    return { clientesAtivos, impressoras, financeiro }
  }
}
