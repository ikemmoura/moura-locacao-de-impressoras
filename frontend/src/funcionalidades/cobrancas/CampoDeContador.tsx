import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState } from 'react'
import type { LeituraDoMes } from '../../../../shared/dominio/leitura'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Botao, Campo } from '../../compartilhado/ui'

type Props = {
  leitura: Pick<LeituraDoMes, 'instalacaoId' | 'anterior' | 'atual' | 'cobrada'>
  competencia: string
}

/** Digita e salva o contador do mês de uma impressora. */
export function CampoDeContador({ leitura: l, competencia }: Props) {
  const [texto, setTexto] = useState(String(l.atual ?? ''))
  const cache = useQueryClient()
  const salvar = useMutation({
    mutationFn: async () => {
      const contador = lerCampo(texto, lerInteiro, 'contador', 'Digite o contador, só com números')
      await api('/leituras', 'PUT', { instalacaoId: l.instalacaoId, competencia, contador })
      setTexto(String(contador))
      await cache.invalidateQueries()
    },
  })
  const salvo = l.atual !== null && texto === String(l.atual)
  return (
    <form
      noValidate
      onSubmit={(evento) => {
        evento.preventDefault()
        salvar.mutate()
      }}
    >
      <div className="flex items-end gap-3">
        <Campo
          rotulo="Contador"
          largura="w-36"
          inputMode="numeric"
          dica={`Anterior: ${l.anterior.toLocaleString('pt-BR')}`}
          disabled={l.cobrada}
          value={texto}
          mudar={setTexto}
        />
        <div className="mb-5 grid min-h-10 min-w-24 place-items-center">
          {l.cobrada ? (
            <span className="text-sm text-suave">Já cobrada</span>
          ) : salvo ? (
            <span className="inline-flex items-center gap-1 font-semibold">
              <Check size={18} className="text-fita-verde" />
              Salvo
            </span>
          ) : (
            <Botao type="submit" variante="secundario" disabled={salvar.isPending}>
              {salvar.isPending ? 'Salvando…' : 'Salvar'}
            </Botao>
          )}
        </div>
      </div>
      {salvar.error && (
        <p role="alert" className="max-w-72 text-sm text-erro">
          {salvar.error.message}
        </p>
      )}
    </form>
  )
}
