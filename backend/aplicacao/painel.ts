import type { ResumoPainel } from '../../shared/contratos/respostas'
import type { RepositorioClientes, RepositorioImpressoras } from './portas'

export class CasosDeUsoPainel {
  constructor(
    private readonly clientes: Pick<RepositorioClientes, 'contarAtivos'>,
    private readonly impressoras: Pick<RepositorioImpressoras, 'contarPorStatus'>,
  ) {}

  async resumir(): Promise<ResumoPainel> {
    const [clientesAtivos, impressoras] = await Promise.all([
      this.clientes.contarAtivos(),
      this.impressoras.contarPorStatus(),
    ])
    return { clientesAtivos, impressoras }
  }
}
