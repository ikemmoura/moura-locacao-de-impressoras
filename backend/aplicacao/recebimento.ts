import type { EntradaRecebimento } from '../../shared/contratos/cobranca'
import {
  somar,
  type CobrancaDoDocumento,
  type ItemCobranca,
  type NovaCobranca,
} from '../../shared/dominio/cobranca'
import { formatarReais } from '../../shared/dominio/dinheiro'
import { nomeDaParcela, parcelar, type Parcela } from '../../shared/dominio/parcela'
import type { Usuario } from '../../shared/dominio/usuario'
import { ErroAplicacao } from './erros'
import { impedirPagamentoFuturo } from './pagamento'
import { exigirPermissao } from './permissao'
import type { AlteracaoDeCobranca, GeradorDeId } from './portas'

type Pedido = {
  novoId: GeradorDeId
  origem: { ordemId: string } | { vendaId: string }
  itens: ItemCobranca[]
  recebimento: EntradaRecebimento
  parcelas?: number
  hoje: string
}

/** As cobranças de uma ordem de serviço ou venda: uma já paga, ou uma por parcela a receber. */
export function montarCobrancas(ator: Usuario, pedido: Pedido): NovaCobranca[] {
  const { novoId, origem, itens, recebimento, parcelas = 1, hoje } = pedido
  const { pagamento, vencimento } = recebimento
  const total = somar(itens)
  if (!total) return []
  if (pagamento) {
    exigirPermissao(ator, 'cobrancas')
    impedirPagamentoFuturo(pagamento, hoje)
    if (parcelas > 1) throw new ErroAplicacao('invalido', 'O que já foi pago não tem parcelas', 'parcelas')
  }
  if (total < parcelas) throw new ErroAplicacao('invalido', 'O valor não dá para tantas parcelas', 'parcelas')
  const venceEm = pagamento?.data ?? vencimento
  if (!venceEm) throw new ErroAplicacao('invalido', 'Informe o vencimento', 'vencimento')
  return parcelar(total, parcelas, venceEm).map(({ valorCentavos, ...parcela }) => ({
    id: novoId(),
    contratoId: null,
    ordemId: null,
    vendaId: null,
    ...origem,
    competencia: null,
    ...parcela,
    totalCentavos: valorCentavos,
    status: pagamento ? 'paga' : 'aberta',
    pagamento,
    motivoCancelamento: null,
    itens: parcelas > 1 ? [descreverParcela(parcela, valorCentavos, total)] : itens,
    instalacaoIds: [],
  }))
}

function descreverParcela(
  parcela: Pick<Parcela, 'parcela' | 'parcelas'>,
  valorCentavos: number,
  total: number,
): ItemCobranca {
  const nome = nomeDaParcela(parcela)
  return {
    descricao: `${nome[0]!.toUpperCase()}${nome.slice(1)}, de um total de ${formatarReais(total)}`,
    valorCentavos,
  }
}

export const cancelarCobrancas = (
  cobrancas: CobrancaDoDocumento[],
  motivoCancelamento: string,
): AlteracaoDeCobranca[] =>
  cobrancas.map(({ id }) => ({ id, status: 'cancelada', pagamento: null, motivoCancelamento }))
