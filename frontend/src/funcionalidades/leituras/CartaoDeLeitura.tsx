import type { LeituraDoMes } from '../../../../shared/dominio/leitura'
import { descreverSetor } from '../../../../shared/dominio/setor'
import { CampoDeContador } from '../../compartilhado/CampoDeContador'

export function CartaoDeLeitura({ leitura: l, competencia }: { leitura: LeituraDoMes; competencia: string }) {
  const setor = descreverSetor(l)
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-linha bg-white p-4">
      <div className="min-w-56 flex-1">
        <p className="font-semibold">{l.clienteNome}</p>
        <p className="text-sm text-suave">
          {l.impressora}, série {l.numeroSerie}
          {setor && `, ${setor}`}
        </p>
      </div>
      <CampoDeContador leitura={l} competencia={competencia} />
    </li>
  )
}
