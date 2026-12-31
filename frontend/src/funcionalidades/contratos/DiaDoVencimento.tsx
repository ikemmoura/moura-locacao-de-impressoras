import { lerInteiro } from '../../../../shared/dominio/numero'
import { lerCampo } from '../../compartilhado/numeros'
import { Campo } from '../../compartilhado/ui'

export const lerDiaDoVencimento = (dia: string) =>
  lerCampo(dia, lerInteiro, 'diaVencimento', 'O dia do vencimento vai de 1 a 31')

export function DiaDoVencimento({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  return (
    <Campo
      rotulo="Dia do vencimento"
      nome="diaVencimento"
      inputMode="numeric"
      dica="Do mês seguinte ao cobrado"
      value={valor}
      mudar={mudar}
    />
  )
}
