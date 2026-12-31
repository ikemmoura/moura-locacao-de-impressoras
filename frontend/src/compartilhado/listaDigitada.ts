import { ErroApi } from './api'

// Formulários com uma lista dentro, como as impressoras de um contrato. Os erros apontam o campo
// do item certo, como a API faz: "impressoras.1.setor".

const prefixo = (lista: string, indice: number) => `${lista}.${indice}.`

export function lerLista<T, R>(lista: string, itens: T[], ler: (item: T) => R): R[] {
  return itens.map((item, i) => {
    try {
      return ler(item)
    } catch (erro) {
      if (!(erro instanceof ErroApi)) throw erro
      throw new ErroApi(erro.message, erro.status, prefixo(lista, i) + erro.campo)
    }
  })
}

/** "impressoras.1.setor" → "setor", se for o item deste índice. */
export const campoDoItem = (lista: string, campo: string | undefined, indice: number) =>
  campo?.startsWith(prefixo(lista, indice)) ? campo.slice(prefixo(lista, indice).length) : undefined

/** Diz na mensagem de qual item é o erro: "Impressora 2: ...". */
export function nomearItem(lista: string, nome: string, erro: unknown): unknown {
  if (!(erro instanceof ErroApi)) return erro
  const [daLista, indice] = erro.campo?.split('.') ?? []
  if (daLista !== lista || !indice) return erro
  return new ErroApi(`${nome} ${Number(indice) + 1}: ${erro.message}`, erro.status, erro.campo)
}
