import type { EntradaItem } from '../../shared/contratos/item'
import type { Movimento } from '../../shared/dominio/estoque'
import { variacoesDoEstoque, type Item } from '../../shared/dominio/item'
import { ErroAplicacao } from './erros'
import type { GeradorDeId, Relogio, RepositorioEstoque } from './portas'

type Mudanca = {
  antes: Item[]
  depois: Item[]
  /** "OS 12": aparece nos movimentos do produto. */
  origem: string
  /** Nome da lista enviada, para apontar o item com erro: "pecas.0.quantidade". */
  lista: string
}

/** Os produtos do estoque usados em ordens de serviço e vendas. */
export class ItensDoEstoque {
  constructor(
    private readonly estoque: Pick<RepositorioEstoque, 'buscarVarios'>,
    private readonly novoId: GeradorDeId,
    private readonly hoje: Relogio,
  ) {}

  /** Guarda o nome atual de cada produto. O dos já excluídos vem de `conhecidos`. */
  async descrever(itens: EntradaItem[], lista: string, conhecidos: Item[] = []): Promise<Item[]> {
    const nomes = new Map(conhecidos.map((i) => [i.produtoId, i.descricao]))
    const produtos = await this.estoque.buscarVarios(itens.map((i) => i.produtoId))
    produtos.forEach((p) => nomes.set(p.id, p.nome))
    return itens.map((item, i) => {
      const descricao = nomes.get(item.produtoId)
      if (!descricao) throw new ErroAplicacao('invalido', 'Escolha o produto', `${lista}.${i}.produtoId`)
      return { ...item, descricao }
    })
  }

  /** Movimenta só a diferença. Um produto já excluído não tem para onde voltar. */
  async mover({ antes, depois, origem, lista }: Mudanca): Promise<Movimento[]> {
    const variacoes = variacoesDoEstoque(antes, depois)
    const produtos = await this.estoque.buscarVarios([...variacoes.keys()])
    const saldos = new Map(produtos.map((p) => [p.id, p.saldo]))
    for (const [produtoId, variacao] of variacoes) {
      const saldo = saldos.get(produtoId) ?? 0
      if (saldo + variacao >= 0) continue
      const indice = depois.findLastIndex((i) => i.produtoId === produtoId)
      const { descricao } = depois[indice]!
      throw new ErroAplicacao(
        'conflito',
        saldo ? `Só há ${saldo} de ${descricao} em estoque` : `Não há ${descricao} em estoque`,
        `${lista}.${indice}.quantidade`,
      )
    }
    return [...variacoes]
      .filter(([produtoId]) => saldos.has(produtoId))
      .map(([produtoId, quantidade]) => ({
        id: this.novoId(),
        produtoId,
        tipo: quantidade < 0 ? 'saida' : 'entrada',
        quantidade,
        data: this.hoje(),
        origem,
      }))
  }
}
