import { Plus, Trash2 } from 'lucide-react'
import { useContext } from 'react'
import { escolherProduto, itemEmBranco, type ItemDigitado, type ProdutoEscolhido } from './itemDigitado'
import { campoDoItem } from './listaDigitada'
import { Botao, Campo, ErroDoCampo, EscolhaComBusca } from './ui'

type Props = {
  titulo: string
  /** Como cada item é chamado: "Peça" ou "Produto". */
  nome: string
  /** Nome da lista enviada à API, para mostrar o erro no item certo. */
  lista: string
  vazio?: string
  itens: ItemDigitado[]
  mudar: (itens: ItemDigitado[]) => void
}

/** Lista de produtos do estoque com quantidade e preço. */
export function ItensDoEstoque({ titulo, nome, lista, vazio, itens, mudar }: Props) {
  const erro = useContext(ErroDoCampo)
  const trocar = (novo: ItemDigitado) => mudar(itens.map((i) => (i.chave === novo.chave ? novo : i)))
  return (
    <section>
      <h3 className="mb-2 text-lg font-semibold">{titulo}</h3>
      <ul className="grid gap-3">
        {itens.map((item, indice) => (
          <li
            key={item.chave}
            className="grid grid-cols-2 gap-3 rounded-lg border border-linha p-4 sm:grid-cols-[1fr_6rem_8rem_auto]"
          >
            <ErroDoCampo value={campoDoItem(lista, erro, indice)}>
              <CamposDoItem nome={nome} item={item} mudar={trocar} />
            </ErroDoCampo>
            <Botao
              variante="discreto"
              className="self-start !px-2 !text-erro hover:!bg-red-50 max-sm:col-span-2 max-sm:justify-self-end sm:mt-6"
              aria-label={`Remover ${nome.toLowerCase()} ${indice + 1}`}
              onClick={() => mudar(itens.filter((i) => i !== item))}
            >
              <Trash2 size={18} />
              <span className="sm:hidden">Remover</span>
            </Botao>
          </li>
        ))}
      </ul>
      {!itens.length && vazio && <p className="text-suave">{vazio}</p>}
      <Botao variante="secundario" className="mt-3" onClick={() => mudar([...itens, itemEmBranco()])}>
        <Plus size={18} />
        Adicionar {nome.toLowerCase()}
      </Botao>
    </section>
  )
}

type PropsDoItem = { nome: string; item: ItemDigitado; mudar: (item: ItemDigitado) => void }

function CamposDoItem({ nome, item, mudar }: PropsDoItem) {
  return (
    <>
      <div className="max-sm:col-span-2">
        <EscolhaComBusca<ProdutoEscolhido>
          rotulo={nome}
          nome="produtoId"
          rota="/estoque"
          descrever={(p) => (p.saldo === undefined ? p.nome : `${p.nome} (${p.saldo} em estoque)`)}
          escolhido={item.produto}
          escolher={(produto) => mudar(escolherProduto(item, produto))}
          seNaoAchar="Cadastre em Estoque, Produtos."
        />
      </div>
      <Campo
        rotulo="Quantidade"
        nome="quantidade"
        inputMode="numeric"
        value={item.quantidade}
        mudar={(quantidade) => mudar({ ...item, quantidade })}
      />
      <Campo
        rotulo="Preço de cada (R$)"
        nome="valorCentavos"
        inputMode="decimal"
        value={item.valor}
        mudar={(valor) => mudar({ ...item, valor })}
      />
    </>
  )
}
