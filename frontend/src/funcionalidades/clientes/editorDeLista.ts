/** Operações de um formulário sobre uma lista de itens (contatos, endereços), sem alterar a original. */
export function editorDeLista<T extends object>(
  itens: T[],
  nomeDaLista: string,
  trocar: (novos: T[]) => void,
) {
  return {
    itens,
    adicionar: (item: T) => trocar([...itens, item]),
    remover: (indice: number) => trocar(itens.filter((_, i) => i !== indice)),
    campo: (indice: number, chave: keyof T & string) => ({
      nome: `${nomeDaLista}.${indice}.${chave}`,
      value: (itens[indice]![chave] as string | null | undefined) ?? '',
      mudar: (valor: string) =>
        trocar(itens.map((item, i) => (i === indice ? { ...item, [chave]: valor } : item))),
    }),
  }
}
