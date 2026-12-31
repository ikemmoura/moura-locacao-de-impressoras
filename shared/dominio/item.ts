import type { ItemCobranca } from './cobranca'

/** Um produto do estoque usado em um serviço ou vendido. Guarda o nome e o preço do dia. */
export type Item = {
  produtoId: string
  descricao: string
  quantidade: number
  /** Preço de uma unidade. */
  valorCentavos: number
}

export const valorDoItem = ({ quantidade, valorCentavos }: Item) => quantidade * valorCentavos
export const somarItens = (itens: Item[]) => itens.reduce((total, i) => total + valorDoItem(i), 0)

export const cobrarItens = (itens: Item[]): ItemCobranca[] =>
  itens.map((i) => ({ descricao: `${i.quantidade}x ${i.descricao}`, valorCentavos: valorDoItem(i) }))

/** Quanto muda o saldo de cada produto quando os itens passam de `antes` para `depois`. */
export function variacoesDoEstoque(antes: Item[], depois: Item[]): Map<string, number> {
  const variacoes = new Map<string, number>()
  const somar = (produtoId: string, n: number) =>
    variacoes.set(produtoId, (variacoes.get(produtoId) ?? 0) + n)
  antes.forEach((i) => somar(i.produtoId, i.quantidade))
  depois.forEach((i) => somar(i.produtoId, -i.quantidade))
  return new Map([...variacoes].filter(([, n]) => n !== 0))
}
