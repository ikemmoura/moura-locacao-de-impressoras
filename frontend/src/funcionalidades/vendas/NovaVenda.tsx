import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ResumoCliente } from '../../../../shared/dominio/cliente'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais, lerCentavos } from '../../../../shared/dominio/dinheiro'
import type { VendaDetalhada } from '../../../../shared/dominio/venda'
import { api, ErroApi } from '../../compartilhado/api'
import {
  itemEmBranco,
  lerItem,
  lerValor,
  totalDigitado,
  type ItemDigitado,
} from '../../compartilhado/itemDigitado'
import { ItensDoEstoque } from '../../compartilhado/ItensDoEstoque'
import { lerLista, nomearItem } from '../../compartilhado/listaDigitada'
import { Campo, EscolhaComBusca, JanelaFormulario, Selecao } from '../../compartilhado/ui'
import { FORMAS_DE_PAGAR, lerRecebimento, type FormaDePagar } from './formaDePagar'

type Props = { fechar: () => void; aoCriar: (venda: VendaDetalhada) => void }

export function NovaVenda({ fechar, aoCriar }: Props) {
  const cache = useQueryClient()
  const [itens, setItens] = useState(() => [itemEmBranco()])
  const [desconto, setDesconto] = useState('')
  const [cliente, setCliente] = useState<ResumoCliente>()
  const [forma, setForma] = useState<FormaDePagar>('pix')
  const [vencimento, setVencimento] = useState(hojeNoBrasil())
  const total = totalDigitado(itens) - (lerCentavos(desconto) ?? 0)

  function lerVenda() {
    const lidos = lerLista('itens', itens, lerItemVendido)
    const descontoCentavos = lerValor(desconto, 'descontoCentavos')
    if (total < 0) throw new ErroApi('O desconto é maior que o total', 400, 'descontoCentavos')
    return {
      clienteId: cliente?.id,
      itens: lidos,
      descontoCentavos,
      ...(total > 0 ? lerRecebimento(forma, vencimento, total) : {}),
    }
  }
  async function salvar() {
    try {
      const venda = await api<VendaDetalhada>('/vendas', 'POST', lerVenda())
      void cache.invalidateQueries()
      fechar()
      aoCriar(venda)
    } catch (erro) {
      throw nomearItem('itens', 'Produto', erro)
    }
  }
  return (
    <JanelaFormulario titulo="Nova venda" textoSalvar="Registrar venda" fechar={fechar} salvar={salvar}>
      <ItensDoEstoque titulo="Produtos" nome="Produto" lista="itens" itens={itens} mudar={setItens} />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Selecao rotulo="Pagamento" valor={forma} opcoes={FORMAS_DE_PAGAR} mudar={setForma} />
        <Campo
          rotulo="Desconto (R$)"
          nome="descontoCentavos"
          inputMode="decimal"
          dica="Opcional"
          value={desconto}
          mudar={setDesconto}
        />
        <EscolhaComBusca<ResumoCliente>
          rotulo={forma === 'depois' ? 'Cliente' : 'Cliente (opcional)'}
          nome="clienteId"
          rota="/clientes"
          descrever={(c) => c.nome}
          escolhido={cliente}
          escolher={setCliente}
          seNaoAchar="Cadastre o cliente em Clientes."
        />
        {forma === 'depois' && (
          <Campo
            rotulo="Vencimento"
            nome="vencimento"
            type="date"
            dica="O valor fica a receber em Cobranças"
            value={vencimento}
            mudar={setVencimento}
          />
        )}
      </div>
      <p className="mt-5 flex justify-between text-lg font-semibold">
        <span>Total</span>
        <output className="tabular-nums">{formatarReais(total)}</output>
      </p>
    </JanelaFormulario>
  )
}

/** Diferente de uma peça em garantia, vender sem preço costuma ser esquecimento. Para brinde, digita-se zero. */
function lerItemVendido(item: ItemDigitado) {
  if (item.produto && !item.valor.trim()) throw new ErroApi('Informe o preço', 400, 'valorCentavos')
  return lerItem(item)
}
