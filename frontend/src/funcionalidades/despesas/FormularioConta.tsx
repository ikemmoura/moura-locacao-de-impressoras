import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import type { Conta } from '../../../../shared/dominio/despesa'
import { api } from '../../compartilhado/api'
import { Campo, JanelaFormulario, Texto } from '../../compartilhado/ui'
import { CamposDaDespesa, useIdentificacao } from './CamposDaDespesa'

export function FormularioConta({ conta, fechar }: { conta?: Conta; fechar: () => void }) {
  const cache = useQueryClient()
  const { digitado, mudar, ler } = useIdentificacao(conta)
  const [vencimento, setVencimento] = useState(conta?.vencimento ?? hojeNoBrasil())

  async function salvar() {
    const dados = { ...ler(), vencimento }
    await (conta ? api(`/contas/${conta.id}`, 'PUT', dados) : api('/contas', 'POST', dados))
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo={conta ? 'Editar conta' : 'Nova conta'} fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <CamposDaDespesa digitado={digitado} mudar={mudar} />
        <Campo rotulo="Vencimento" nome="vencimento" type="date" value={vencimento} mudar={setVencimento} />
        <div className="sm:col-span-2">
          <Texto
            rotulo="Observações"
            value={digitado.observacoes}
            mudar={(observacoes) => mudar({ ...digitado, observacoes })}
          />
        </div>
      </div>
    </JanelaFormulario>
  )
}
