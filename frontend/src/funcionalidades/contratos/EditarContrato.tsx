import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ContratoDetalhado } from '../../../../shared/dominio/contrato'
import { api } from '../../compartilhado/api'
import { Campo, JanelaFormulario, Texto } from '../../compartilhado/ui'
import { DiaDoVencimento, lerDiaDoVencimento } from './DiaDoVencimento'

export function EditarContrato({ contrato, fechar }: { contrato: ContratoDetalhado; fechar: () => void }) {
  const cache = useQueryClient()
  const [diaVencimento, setDia] = useState(String(contrato.diaVencimento))
  const [vigenciaAte, setVigencia] = useState(contrato.vigenciaAte ?? '')
  const [observacoes, setObservacoes] = useState(contrato.observacoes ?? '')

  async function salvar() {
    await api(`/contratos/${contrato.id}`, 'PUT', {
      diaVencimento: lerDiaDoVencimento(diaVencimento),
      vigenciaAte,
      observacoes,
    })
    void cache.invalidateQueries()
    fechar()
  }
  return (
    <JanelaFormulario titulo={`Contrato ${contrato.numero}`} fechar={fechar} salvar={salvar}>
      <div className="grid gap-4 sm:grid-cols-2">
        <DiaDoVencimento valor={diaVencimento} mudar={setDia} />
        <Campo
          rotulo="Vigência até"
          nome="vigenciaAte"
          type="date"
          dica="Opcional"
          value={vigenciaAte}
          mudar={setVigencia}
        />
        <Texto
          rotulo="Observações"
          nome="observacoes"
          largura="sm:col-span-2"
          value={observacoes}
          mudar={setObservacoes}
        />
      </div>
    </JanelaFormulario>
  )
}
