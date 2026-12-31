import { centavosParaTexto, lerCentavos } from '../../../../shared/dominio/dinheiro'
import type { Produto } from '../../../../shared/dominio/estoque'
import { lerInteiro } from '../../../../shared/dominio/numero'
import type { Peca } from '../../../../shared/dominio/ordem'
import { ErroApi } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'

/** Peças que já estavam na ordem não trazem o saldo. */
export type ProdutoEscolhido = Pick<Produto, 'id' | 'nome'> & { saldo?: number }

export type PecaDigitada = {
  /** Identifica a linha enquanto a peça ainda não foi escolhida. */
  chave: string
  produto: ProdutoEscolhido | undefined
  quantidade: string
  valor: string
}

export const pecaEmBranco = (): PecaDigitada => ({
  chave: crypto.randomUUID(),
  produto: undefined,
  quantidade: '1',
  valor: '',
})
export const editarPeca = (p: Peca): PecaDigitada => ({
  chave: crypto.randomUUID(),
  produto: { id: p.produtoId, nome: p.descricao },
  quantidade: String(p.quantidade),
  valor: centavosParaTexto(p.valorCentavos),
})

export function lerPeca({ produto, quantidade, valor }: PecaDigitada) {
  if (!produto) throw new ErroApi('Escolha a peça', 400, 'produtoId')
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
export function totalDigitado(maoDeObra: string, pecas: PecaDigitada[]): number {
  const dasPecas = pecas.map((p) => (lerInteiro(p.quantidade) ?? 0) * (lerCentavos(p.valor) ?? 0))
  return dasPecas.reduce((total, valor) => total + valor, lerCentavos(maoDeObra) ?? 0)
}
