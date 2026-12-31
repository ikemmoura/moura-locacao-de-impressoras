import { Link } from 'react-router'
import type { PendenciaDeContrato, ResultadoGeracao } from '../../../../shared/contratos/respostas'
import type { ImpressoraPendente } from '../../../../shared/dominio/cobranca'
import { Aviso } from '../../compartilhado/ui'

type Props = ResultadoGeracao & { competencia: string }

/** O que foi gerado e as impressoras que ainda faltam. */
export function ResultadoDaGeracao({ geradas, pendencias, competencia }: Props) {
  const semLeitura = pendencias.filter((p) => p.faltaLeitura)
  return (
    <Aviso tipo="info">
      <p className="font-semibold">
        {geradas || pendencias.length
          ? `Cobranças geradas: ${geradas}`
          : 'Nada a gerar: as impressoras deste mês já foram cobradas.'}
      </p>
      {pendencias.length > 0 && (
        <>
          <p className="mt-2">Ainda não cobradas:</p>
          <ul className="mt-2 grid gap-3">
            {pendencias.map((p) => (
              <PendenciaDoContrato key={`${p.contratoId} ${p.motivo}`} pendencia={p} />
            ))}
          </ul>
        </>
      )}
      {semLeitura.length > 0 && (
        <p className="mt-3">
          <Link to={`/leituras?mes=${competencia}`} className="font-semibold underline">
            Informar as leituras que faltam
          </Link>{' '}
          e depois gere de novo: só entram as que ainda não foram cobradas.
        </p>
      )}
    </Aviso>
  )
}

function PendenciaDoContrato({ pendencia: p }: { pendencia: PendenciaDeContrato }) {
  return (
    <li>
      <Link to={`/contratos/${p.contratoId}`} className="underline">
        {p.clienteNome}, contrato {p.contratoNumero}
      </Link>
      : {p.motivo}
      <ul className="list-inside list-disc">
        {p.impressoras.map((i) => (
          <li key={i.numeroSerie}>{descrever(i)}</li>
        ))}
      </ul>
    </li>
  )
}

const descrever = ({ impressora, numeroSerie, setor, local }: ImpressoraPendente) =>
  [impressora, `série ${numeroSerie}`, setor, local].filter(Boolean).join(', ')
