import { useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { LeituraDoMes } from '../../../../shared/dominio/leitura'
import { lerInteiro } from '../../../../shared/dominio/numero'
import { descreverLugar } from '../../../../shared/dominio/setor'
import { api } from '../../compartilhado/api'
import { lerCampo } from '../../compartilhado/numeros'
import { Botao, Campo } from '../../compartilhado/ui'

const milhar = (n: number) => n.toLocaleString('pt-BR')

export function CartaoDeLeitura({ leitura: l, competencia }: { leitura: LeituraDoMes; competencia: string }) {
  const [pb, setPb] = useState(String(l.atual?.pb ?? ''))
  const [cor, setCor] = useState(String(l.atual?.cor ?? ''))
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const lugar = descreverLugar(l)
  const cache = useQueryClient()
  const mudou = pb !== String(l.atual?.pb ?? '') || cor !== String(l.atual?.cor ?? '')

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErro('')
    setSalvando(true)
    try {
      const ler = (texto: string) =>
        lerCampo(texto, lerInteiro, 'contador', 'Digite o contador, só com números')
      const contador = { pb: ler(pb), cor: l.colorida ? ler(cor) : l.anterior.cor }
      await api('/leituras', 'PUT', { instalacaoId: l.instalacaoId, competencia, contador })
      setPb(String(contador.pb))
      if (l.colorida) setCor(String(contador.cor))
      await cache.invalidateQueries({ queryKey: ['leituras'] })
    } catch (e) {
      setErro((e as Error).message)
    }
    setSalvando(false)
  }

  return (
    <li className="rounded-lg border border-linha bg-white p-4">
      <form onSubmit={salvar} noValidate className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1 basis-full self-center sm:basis-auto">
          <p className="font-semibold">{l.clienteNome}</p>
          <p className="text-sm text-suave">
            {l.impressora}, série {l.numeroSerie}
            {lugar && `, ${lugar}`}
          </p>
        </div>
        <Campo
          rotulo="Contador P&B"
          largura="w-36"
          inputMode="numeric"
          dica={`Anterior: ${milhar(l.anterior.pb)}`}
          disabled={l.cobrada}
          value={pb}
          mudar={setPb}
        />
        {l.colorida && (
          <Campo
            rotulo="Contador colorido"
            largura="w-36"
            inputMode="numeric"
            dica={`Anterior: ${milhar(l.anterior.cor)}`}
            disabled={l.cobrada}
            value={cor}
            mudar={setCor}
          />
        )}
        <div className="mb-5 grid min-h-10 min-w-28 place-items-center">
          {l.cobrada ? (
            <span className="text-sm text-suave">Já cobrada</span>
          ) : l.atual && !mudou ? (
            <span className="inline-flex items-center gap-1 font-semibold">
              <Check size={18} className="text-fita-verde" />
              Salva
            </span>
          ) : (
            <Botao type="submit" disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </Botao>
          )}
        </div>
      </form>
      {erro && (
        <p role="alert" className="text-sm text-erro">
          {erro}
        </p>
      )}
    </li>
  )
}
