import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { hojeNoBrasil } from '../../../../shared/dominio/data'
import { descreverImpressora, type Impressora } from '../../../../shared/dominio/impressora'
import type { ManutencaoDetalhada } from '../../../../shared/dominio/manutencao'
import { api } from '../../compartilhado/api'
import { Campo, EscolhaComBusca, JanelaFormulario, Texto } from '../../compartilhado/ui'

export function AbrirChamado({ fechar, aoAbrir }: { fechar: () => void; aoAbrir: (id: string) => void }) {
  const cache = useQueryClient()
  const [impressora, setImpressora] = useState<Impressora>()
  const [problema, setProblema] = useState('')
  const [abertaEm, setAbertaEm] = useState(hojeNoBrasil())

  async function salvar() {
    const dados = { impressoraId: impressora?.id ?? '', problema, abertaEm }
    const { id } = await api<ManutencaoDetalhada>('/manutencoes', 'POST', dados)
    void cache.invalidateQueries()
    fechar()
    aoAbrir(id)
  }
  return (
    <JanelaFormulario titulo="Abrir chamado" textoSalvar="Abrir" fechar={fechar} salvar={salvar}>
      <div className="grid gap-4">
        <EscolhaComBusca
          rotulo="Impressora"
          nome="impressoraId"
          rota="/impressoras"
          seNaoAchar="Informe o número de série dela em Impressoras, na página do modelo."
          descrever={descreverImpressora}
          escolhido={impressora}
          escolher={setImpressora}
        />
        <Texto rotulo="Problema" nome="problema" value={problema} mudar={setProblema} />
        <Campo rotulo="Aberto em" nome="abertaEm" type="date" value={abertaEm} mudar={setAbertaEm} />
      </div>
    </JanelaFormulario>
  )
}
