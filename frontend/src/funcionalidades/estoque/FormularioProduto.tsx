import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { centavosParaTexto, lerCentavos } from '../../../../shared/dominio/dinheiro'
import type { Produto } from '../../../../shared/dominio/estoque'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo, JanelaFormulario } from '../../compartilhado/ui'
import { ExcluirProduto } from './ExcluirProduto'
import { UltimosMovimentos } from './UltimosMovimentos'

export function FormularioProduto({ produto, fechar }: { produto?: Produto; fechar: () => void }) {
  const cache = useQueryClient()
  const saldoAtual = String(produto?.saldo ?? '')
  const [digitado, setDigitado] = useState({
    nome: produto?.nome ?? '',
    saldo: saldoAtual,
    avisarEm: String(produto?.avisarEm || ''),
    precoCentavos: centavosParaTexto(produto?.precoCentavos),
  })
  const campo = (nome: keyof typeof digitado) => ({
    nome,
    value: digitado[nome],
    mudar: (v: string) => setDigitado({ ...digitado, [nome]: v }),
  })
  const lerQuantidade = (nome: 'saldo' | 'avisarEm') =>
    digitado[nome].trim() ? lerCampo(digitado[nome], lerInteiro, nome, 'A quantidade deve ter só números') : 0

  function concluir() {
    // Só a lista e o Painel: os movimentos de um produto excluído já não existem.
    void cache.invalidateQueries({ queryKey: ['estoque', 'lista'] })
    void cache.invalidateQueries({ queryKey: ['painel'] })
    fechar()
  }
  async function salvar() {
    const dados = {
      nome: digitado.nome,
      avisarEm: lerQuantidade('avisarEm'),
      precoCentavos: digitado.precoCentavos.trim()
        ? lerCampo(digitado.precoCentavos, lerCentavos, 'precoCentavos', 'Preço inválido. Exemplo: 89,90')
        : null,
      // Sem mudança, não vai: outra pessoa pode ter mexido no estoque enquanto a janela estava aberta.
      saldo: digitado.saldo === saldoAtual ? undefined : lerQuantidade('saldo'),
    }
    await (produto ? api(`/estoque/${produto.id}`, 'PUT', dados) : api('/estoque', 'POST', dados))
    concluir()
  }
  return (
    <JanelaFormulario titulo={produto ? 'Editar produto' : 'Novo produto'} fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Nome" largura="sm:col-span-2" placeholder="Toner 26A (HP M402)" {...campo('nome')} />
        <Campo
          rotulo="Quantidade"
          inputMode="numeric"
          dica={produto ? 'Mude só para corrigir' : 'O que você tem agora'}
          {...campo('saldo')}
        />
        <Campo
          rotulo="Avisar quando chegar a"
          inputMode="numeric"
          dica="Em branco, não avisa"
          {...campo('avisarEm')}
        />
        <Campo rotulo="Preço de venda (R$)" inputMode="decimal" dica="Opcional" {...campo('precoCentavos')} />
      </div>
      {produto && (
        <>
          <UltimosMovimentos produtoId={produto.id} />
          <ExcluirProduto produtoId={produto.id} aoExcluir={concluir} />
        </>
      )}
    </JanelaFormulario>
  )
}
