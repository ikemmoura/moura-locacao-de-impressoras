import { Link } from 'react-router'
import type { ContratoDoMes } from '../../../../shared/contratos/respostas'
import { NOME_SITUACAO, somar, type ResumoCobranca } from '../../../../shared/dominio/cobranca'
import { formatarData, hojeNoBrasil } from '../../../../shared/dominio/data'
import { formatarReais } from '../../../../shared/dominio/dinheiro'
import { situacaoDe } from '../../../../shared/dominio/pagamento'
import { agruparPorSetor, descreverSetor } from '../../../../shared/dominio/setor'
import { CampoDeContador } from '../../compartilhado/CampoDeContador'
import { Botao, EtiquetaSituacao } from '../../compartilhado/ui'

type Props = { contrato: ContratoDoMes; competencia: string; abrirCobranca: (id: string) => void }

/** Um cliente no mês: as cobranças já geradas e as impressoras que ainda faltam cobrar. */
export function CartaoDoContrato({ contrato: c, competencia, abrirCobranca }: Props) {
  const impressoras = agruparPorSetor(c.impressoras).flatMap((grupo) => grupo.itens)
  return (
    <li className="rounded-lg border border-linha bg-white">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-linha px-4 py-3">
        <h2 className="text-lg font-semibold">{c.clienteNome}</h2>
        <Link to={`/contratos/${c.contratoId}`} className="text-sm text-marca underline">
          Contrato {c.contratoNumero}
        </Link>
      </div>
      <ul className="divide-y divide-linha">
        {c.cobrancas.map((cobranca) => (
          <LinhaDaCobranca key={cobranca.id} cobranca={cobranca} abrir={() => abrirCobranca(cobranca.id)} />
        ))}
        {impressoras.map((i) => (
          <LinhaDaImpressora key={i.instalacaoIds.at(-1)} impressora={i} competencia={competencia} />
        ))}
        {!c.cobrancas.length && !impressoras.length && (
          <li className="px-4 py-3 text-suave">Nenhuma impressora instalada neste mês.</li>
        )}
      </ul>
    </li>
  )
}

function LinhaDaCobranca({ cobranca: c, abrir }: { cobranca: ResumoCobranca; abrir: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
      <div className="min-w-48 flex-1">
        <EtiquetaSituacao valor={situacaoDe(c, hojeNoBrasil())} nomes={NOME_SITUACAO} />
        <p className="text-sm text-suave">Vence em {formatarData(c.vencimento)}</p>
      </div>
      <span className="font-semibold tabular-nums">{formatarReais(c.totalCentavos)}</span>
      <Botao variante="secundario" className="min-w-28" onClick={abrir}>
        {c.status === 'aberta' ? 'Recebido' : 'Ver'}
      </Botao>
    </li>
  )
}

type PropsDaImpressora = { impressora: ContratoDoMes['impressoras'][number]; competencia: string }

function LinhaDaImpressora({ impressora: i, competencia }: PropsDaImpressora) {
  const setor = descreverSetor(i)
  const excedente = i.itens[1]
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
      <div className="min-w-56 flex-1">
        <p>
          {i.impressora}, série {i.numeroSerie}
        </p>
        {setor && <p className="text-sm text-suave first-letter:uppercase">{setor}</p>}
        {excedente && <p className="text-sm text-suave">{excedente.descricao}</p>}
      </div>
      {i.leitura && <CampoDeContador leitura={i.leitura} competencia={competencia} />}
      <span className="ml-auto min-w-28 text-right">
        {i.motivo ? (
          <span className="text-sm text-suave">{i.motivo}</span>
        ) : (
          <span className="font-semibold tabular-nums">{formatarReais(somar(i.itens))}</span>
        )}
      </span>
    </li>
  )
}
