import type { ContratoDoMes } from '../../../../shared/contratos/respostas'
import { somar } from '../../../../shared/dominio/cobranca'

type Impressora = ContratoDoMes['impressoras'][number]

export const faltaContador = ({ leitura }: Impressora) => leitura?.atual === null

/** `prontas`: quantas cobranças serão geradas agora, uma por contrato. */
export function resumirMes(contratos: ContratoDoMes[]) {
  const itensPorContrato = contratos.map((c) => c.impressoras.flatMap((i) => i.itens))
  return {
    prontas: itensPorContrato.filter((itens) => itens.length).length,
    totalCentavos: somar(itensPorContrato.flat()),
    semContador: contratos.flatMap((c) => c.impressoras).filter(faltaContador).length,
  }
}
