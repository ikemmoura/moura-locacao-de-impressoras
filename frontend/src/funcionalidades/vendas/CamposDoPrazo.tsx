import { formatarData } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { MAXIMO_DE_PARCELAS, parcelar } from '../../../../shared/dominio/parcela'
import { Campo, Selecao } from '../../compartilhado/ui'
import type { Prazo } from './formaDePagar'

const OPCOES = Array.from({ length: MAXIMO_DE_PARCELAS }, (_, i): [string, string] => [
  String(i + 1),
  i ? `${i + 1} vezes` : 'Uma vez só',
])

type Props = { prazo: Prazo; mudar: (prazo: Prazo) => void; totalCentavos: number }

/** Em quantas vezes e a partir de quando, com as parcelas à vista antes de registrar. */
export function CamposDoPrazo({ prazo, mudar, totalCentavos }: Props) {
  const { parcelas, vencimento } = prazo
  const parcelado = parcelas > 1
  return (
    <>
      <Selecao
        rotulo="Parcelas"
        nome="parcelas"
        valor={String(parcelas)}
        opcoes={OPCOES}
        mudar={(v) => mudar({ ...prazo, parcelas: Number(v) })}
      />
      <Campo
        rotulo={parcelado ? 'Primeiro vencimento' : 'Vencimento'}
        nome="vencimento"
        type="date"
        dica={parcelado ? 'As outras vencem no mesmo dia, mês a mês' : 'O valor fica a receber em Cobranças'}
        value={vencimento}
        mudar={(v) => mudar({ ...prazo, vencimento: v })}
      />
      {parcelado && vencimento && totalCentavos > 0 && (
        <ol
          aria-label="Parcelas da venda"
          className="grid gap-x-6 gap-y-1 rounded-lg bg-fundo p-4 tabular-nums sm:col-span-2 sm:grid-cols-2"
        >
          {parcelar(totalCentavos, parcelas, vencimento).map((p) => (
            <li key={p.parcela} className="flex justify-between gap-3">
              <span>
                {p.parcela}ª em {formatarData(p.vencimento)}
              </span>
              <span>{formatarReais(p.valorCentavos)}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
