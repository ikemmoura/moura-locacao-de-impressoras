import { formatarReais } from '../../../../shared/dominio/dinheiro'
import type { VendaDetalhada } from '../../../../shared/dominio/venda'
import { api } from '../../compartilhado/api'
import { JanelaDeAcao } from '../../compartilhado/JanelaDeAcao'

export function CancelarVenda({ venda, fechar }: { venda: VendaDetalhada; fechar: () => void }) {
  const pago = venda.cobranca?.pagamento
  const enviar = () => api(`/vendas/${venda.id}/cancelamento`, 'POST', {})
  return (
    <JanelaDeAcao titulo="Cancelar venda" botao="Cancelar venda" fechar={fechar} enviar={enviar}>
      <p>Os produtos voltam para o estoque, e o valor sai das cobranças. Não dá para desfazer.</p>
      {pago && (
        <p className="mt-3 font-semibold">
          Esta venda já foi paga: devolva {formatarReais(pago.valorCentavos)} ao cliente.
        </p>
      )}
    </JanelaDeAcao>
  )
}
