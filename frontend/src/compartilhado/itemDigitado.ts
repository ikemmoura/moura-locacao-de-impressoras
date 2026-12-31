import { centavosParaTexto, lerCentavos } from '../../../shared/dominio/dinheiro'
import type { Produto } from '../../../shared/dominio/estoque'
import { lerInteiro } from '../../../shared/dominio/numero'
import type { Item } from '../../../shared/dominio/item'
import { ErroApi } from './api'
import { lerCampo } from './numeros'

/** O que já estava gravado traz só o nome. */
export type ProdutoEscolhido = Pick<Produto, 'id' | 'nome'> &
  Partial<Pick<Produto, 'saldo' | 'precoCentavos'>>

export type ItemDigitado = {
  /** Identifica a linha enquanto o produto ainda não foi escolhido. */
  chave: string
  produto: ProdutoEscolhido | undefined
  quantidade: string
  valor: string
}

export const itemEmBranco = (): ItemDigitado => ({
  chave: crypto.randomUUID(),
  produto: undefined,
  quantidade: '1',
  valor: '',
})
export const editarItem = (p: Item): ItemDigitado => ({
  chave: crypto.randomUUID(),
  produto: { id: p.produtoId, nome: p.descricao },
  quantidade: String(p.quantidade),
  valor: centavosParaTexto(p.valorCentavos),
})

export function lerItem({ produto, quantidade, valor }: ItemDigitado) {
  if (!produto) throw new ErroApi('Escolha o produto', 400, 'produtoId')
  return {
    produtoId: produto.id,
    quantidade: lerCampo(quantidade, lerInteiro, 'quantidade', 'Quantidade inválida'),
    valorCentavos: lerValor(valor, 'valorCentavos'),
  }
}

/** Vazio vale zero: peça ou serviço sem custo, como em garantia. */
export const lerValor = (texto: string, campo: string) =>
  texto.trim() ? lerCampo(texto, lerCentavos, campo, 'Valor inválido. Exemplo: 80,00') : 0

/** Soma o que já dá para entender, enquanto se digita. */
export const totalDigitado = (itens: ItemDigitado[]) =>
  itens.reduce((total, i) => total + (lerInteiro(i.quantidade) ?? 0) * (lerCentavos(i.valor) ?? 0), 0)

/** Trocar o produto traz o preço de venda dele. */
export const escolherProduto = (item: ItemDigitado, produto?: ProdutoEscolhido): ItemDigitado => ({
  ...item,
  produto,
  valor: produto ? centavosParaTexto(produto.precoCentavos) : item.valor,
})
