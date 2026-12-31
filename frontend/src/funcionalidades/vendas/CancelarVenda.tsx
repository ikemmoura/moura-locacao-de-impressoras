import { formatarReais } from '../../../../shared/dominio/dinheiro'
import type { VendaDetalhada } from '../../../../shared/dominio/venda'
import { api } from '../../compartilhado/api'
import { JanelaDeAcao } from '../../compartilhado/JanelaDeAcao'

export function CancelarVenda({ venda, fechar }: { venda: VendaDetalhada; fechar: () => void }) {
  const recebido = venda.cobrancas.reduce((total, c) => total + (c.pagamento?.valorCentavos ?? 0), 0)
  const enviar = () => api(`/vendas/${venda.id}/cancelamento`, 'POST', {})
  return (
    <JanelaDeAcao titulo="Cancelar venda" botao="Cancelar venda" fechar={fechar} enviar={enviar}>
      <p>Os produtos voltam para o estoque, e o valor sai das cobranças. Não dá para desfazer.</p>
      {recebido > 0 && (
        <p className="mt-3 font-semibold">
          O cliente já pagou {formatarReais(recebido)} por esta venda: devolva o valor.
        </p>
      )}
    </JanelaDeAcao>
  )
}
