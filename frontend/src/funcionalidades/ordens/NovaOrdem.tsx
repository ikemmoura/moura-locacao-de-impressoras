import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ResumoCliente } from '../../../../shared/dominio/cliente'
import type { OrdemDetalhada } from '../../../../shared/dominio/ordem'
import { api, ErroApi } from '../../compartilhado/api'
import { EscolhaComBusca, JanelaFormulario } from '../../compartilhado/ui'
import { CamposDaRecepcao, RECEPCAO_EM_BRANCO } from './CamposDaRecepcao'

type Props = { fechar: () => void; aoCriar: (ordem: OrdemDetalhada) => void }

export function NovaOrdem({ fechar, aoCriar }: Props) {
  const cache = useQueryClient()
  const [cliente, setCliente] = useState<ResumoCliente>()
  const [recepcao, setRecepcao] = useState(RECEPCAO_EM_BRANCO)
  async function salvar() {
    if (!cliente) throw new ErroApi('Escolha o cliente', 400, 'clienteId')
    const ordem = await api<OrdemDetalhada>('/ordens', 'POST', { ...recepcao, clienteId: cliente.id })
    void cache.invalidateQueries()
    fechar()
    aoCriar(ordem)
  }
  return (
    <JanelaFormulario
      titulo="Nova ordem de serviço"
      textoSalvar="Abrir ordem"
      fechar={fechar}
      salvar={salvar}
    >
      <div className="mb-4">
        <EscolhaComBusca<ResumoCliente>
          rotulo="Cliente"
          nome="clienteId"
          rota="/clientes"
          descrever={(c) => c.nome}
          escolhido={cliente}
          escolher={setCliente}
          seNaoAchar="Cadastre o cliente em Clientes."
        />
      </div>
      <CamposDaRecepcao valor={recepcao} mudar={setRecepcao} />
    </JanelaFormulario>
  )
}
