import { Plus, Trash2 } from 'lucide-react'
import { useContext } from 'react'
import { campoDoItem } from '../../compartilhado/listaDigitada'
import { Botao, Campo, ErroDoCampo, EscolhaComBusca } from '../../compartilhado/ui'
import { pecaEmBranco, type PecaDigitada, type ProdutoEscolhido } from './pecaDigitada'

type Props = { pecas: PecaDigitada[]; mudar: (pecas: PecaDigitada[]) => void }

export function PecasUsadas({ pecas, mudar }: Props) {
  const erro = useContext(ErroDoCampo)
  const trocar = (nova: PecaDigitada) => mudar(pecas.map((p) => (p.chave === nova.chave ? nova : p)))
  return (
    <section className="mt-6">
      <h3 className="mb-2 text-lg font-semibold">Peças usadas</h3>
      <ul className="grid gap-3">
        {pecas.map((peca, indice) => (
          <li
            key={peca.chave}
            className="grid grid-cols-2 gap-3 rounded-lg border border-linha p-4 sm:grid-cols-[1fr_6rem_8rem_auto]"
          >
            <ErroDoCampo value={campoDoItem('pecas', erro, indice)}>
              <CamposDaPeca peca={peca} mudar={trocar} />
            </ErroDoCampo>
            <Botao
              variante="discreto"
              className="self-start !px-2 !text-erro hover:!bg-red-50 max-sm:col-span-2 max-sm:justify-self-end sm:mt-6"
              aria-label={`Remover peça ${indice + 1}`}
              onClick={() => mudar(pecas.filter((p) => p !== peca))}
            >
              <Trash2 size={18} />
              <span className="sm:hidden">Remover</span>
            </Botao>
          </li>
        ))}
      </ul>
      {!pecas.length && <p className="text-suave">Nenhuma. As peças usadas saem do estoque ao salvar.</p>}
      <Botao variante="secundario" className="mt-3" onClick={() => mudar([...pecas, pecaEmBranco()])}>
        <Plus size={18} />
        Adicionar peça
      </Botao>
    </section>
  )
}

function CamposDaPeca({ peca, mudar }: { peca: PecaDigitada; mudar: (p: PecaDigitada) => void }) {
  return (
    <>
      <div className="max-sm:col-span-2">
        <EscolhaComBusca<ProdutoEscolhido>
          rotulo="Peça"
          nome="produtoId"
          rota="/estoque"
          descrever={(p) => (p.saldo === undefined ? p.nome : `${p.nome} (${p.saldo} em estoque)`)}
          escolhido={peca.produto}
          escolher={(produto) => mudar({ ...peca, produto })}
          seNaoAchar="Cadastre em Estoque, Toner e peças."
        />
      </div>
      <Campo
        rotulo="Quantidade"
        nome="quantidade"
        inputMode="numeric"
        value={peca.quantidade}
        mudar={(quantidade) => mudar({ ...peca, quantidade })}
      />
      <Campo
        rotulo="Preço de cada (R$)"
        nome="valorCentavos"
        inputMode="decimal"
        value={peca.valor}
        mudar={(valor) => mudar({ ...peca, valor })}
      />
    </>
  )
}
