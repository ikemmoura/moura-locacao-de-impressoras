import type { EntradaRecebimento } from '../../shared/contratos/cobranca'
import {
  somar,
  type CobrancaDoDocumento,
  type ItemCobranca,
  type NovaCobranca,
} from '../../shared/dominio/cobranca'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { impedirPagamentoFuturo } from './pagamento'
import { exigirPermissao } from './permissao'
import type { AlteracaoDeCobranca } from './portas'

type Pedido = {
  id: string
  origem: { ordemId: string } | { vendaId: string }
  itens: ItemCobranca[]
  recebimento: EntradaRecebimento
  hoje: string
}

/** A cobrança de uma ordem de serviço ou venda, já paga ou a receber. Sem valor, não há cobrança. */
export function montarCobranca(ator: Usuario, pedido: Pedido): NovaCobranca | undefined {
  const { id, origem, itens, recebimento, hoje } = pedido
  const { pagamento, vencimento } = recebimento
  const totalCentavos = somar(itens)
  if (!totalCentavos) return undefined
  if (pagamento) {
    exigirPermissao(ator, 'cobrancas')
    impedirPagamentoFuturo(pagamento, hoje)
  }
  const venceEm = pagamento?.data ?? vencimento
  if (!venceEm) throw new ErroAplicacao('invalido', 'Informe o vencimento', 'vencimento')
  return {
    id,
    contratoId: null,
    ordemId: null,
    vendaId: null,
    ...origem,
    competencia: null,
    vencimento: venceEm,
    totalCentavos,
    status: pagamento ? 'paga' : 'aberta',
    pagamento,
    motivoCancelamento: null,
    itens,
    instalacaoIds: [],
  }
}

export function cancelarCobranca(
  cobranca: CobrancaDoDocumento | null,
  motivoCancelamento: string,
): AlteracaoDeCobranca | undefined {
  return cobranca ? { id: cobranca.id, status: 'cancelada', pagamento: null, motivoCancelamento } : undefined
}
