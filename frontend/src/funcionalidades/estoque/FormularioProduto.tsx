import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  CATEGORIAS_PRODUTO,
  NOME_CATEGORIA_PRODUTO,
  type CategoriaProduto,
  type Produto,
} from '../../../../shared/dominio/estoque'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario, Marcador, Selecao, Texto } from '../../compartilhado/ui'

export const OPCOES_CATEGORIA = CATEGORIAS_PRODUTO.map((c) => [c, NOME_CATEGORIA_PRODUTO[c]] as const)

type Props = { produto?: Produto; fechar: () => void; aoCriar?: (id: string) => void }

export function FormularioProduto({ produto, fechar, aoCriar }: Props) {
  const cache = useQueryClient()
  const [digitado, setDigitado] = useState({
    nome: produto?.nome ?? '',
    categoria: produto?.categoria ?? ('toner' as CategoriaProduto),
    serveEm: produto?.serveEm ?? '',
    avisarEm: String(produto?.avisarEm || ''),
    observacoes: produto?.observacoes ?? '',
    ativo: produto?.ativo ?? true,
  })
  const campo = (nome: 'nome' | 'serveEm' | 'avisarEm' | 'observacoes') => ({
    nome,
    value: digitado[nome],
    mudar: (v: string) => setDigitado({ ...digitado, [nome]: v }),
  })

  async function salvar() {
    const avisarEm = digitado.avisarEm.trim()
      ? lerCampo(digitado.avisarEm, lerInteiro, 'avisarEm', 'A quantidade deve ter só números')
      : 0
    const dados = { ...digitado, avisarEm }
    const { id } = produto
      ? await api<Produto>(`/estoque/${produto.id}`, 'PUT', dados)
      : await api<Produto>('/estoque', 'POST', dados)
    void cache.invalidateQueries()
    fechar()
    aoCriar?.(id)
  }
  return (
    <JanelaFormulario titulo={produto ? 'Editar produto' : 'Novo produto'} fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" placeholder="Toner 26A" {...campo('nome')} />
        <Selecao
          rotulo="Categoria"
          nome="categoria"
          valor={digitado.categoria}
          opcoes={OPCOES_CATEGORIA}
          mudar={(categoria) => setDigitado({ ...digitado, categoria })}
        />
        <Campo rotulo="Serve em" placeholder="HP M402, M426" {...campo('serveEm')} />
        <Campo
          rotulo="Avisar quando chegar a"
          inputMode="numeric"
          dica="Em branco, não avisa"
          {...campo('avisarEm')}
        />
        <Texto rotulo="Observações" largura="sm:col-span-2" {...campo('observacoes')} />
        {produto && (
          <Marcador
            rotulo="Produto em uso"
            valor={digitado.ativo}
            mudar={(ativo) => setDigitado({ ...digitado, ativo })}
          />
        )}
      </div>
    </JanelaFormulario>
  )
}
