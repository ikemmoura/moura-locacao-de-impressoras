import type {
  CondicoesPaginas,
  ContratoDetalhado,
  InstalacaoDetalhada,
} from '../../../../shared/dominio/contrato'
import { formatarData } from '../../../../shared/dominio/data'
import { formatarPrecoPorPagina, formatarReais } from '../../../../shared/dominio/dinheiro'
import { agruparPorSetor, type GrupoDeSetor } from '../../../../shared/dominio/setor'
import { Botao } from '../../compartilhado/ui'

type AcaoDaInstalacao = { tipo: 'retirar' | 'alterar'; instalacao: InstalacaoDetalhada }
type Props = { agir: (a: AcaoDaInstalacao) => void }

export function Instaladas({ contrato, agir }: { contrato: ContratoDetalhado; agir: Props['agir'] }) {
  const grupos = agruparPorSetor(contrato.instalacoes.filter((i) => !i.retiradaEm))
  const porPaginas = contrato.modalidade === 'paginas'
  return (
    <section className="rounded-lg border border-linha bg-white p-5">
      <h2 className="text-lg font-semibold">Impressoras instaladas</h2>
      {!grupos.length && (
        <p className="mt-2 text-suave">
          Nenhuma ainda. O valor do contrato é a soma das impressoras: clique em Instalar impressora para
          informar o modelo, o número de série e o valor.
        </p>
      )}
      {grupos.map((grupo) => (
        <div key={grupo.setor ?? ''} className="mt-4 first-of-type:mt-2">
          {grupos.some((g) => g.setor) && <CabecalhoDoSetor grupo={grupo} porPaginas={porPaginas} />}
          <ul className="divide-y divide-linha">
            {grupo.itens.map((i) => (
              <Linha key={i.id} instalacao={i} agir={agir} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function CabecalhoDoSetor({
  grupo,
  porPaginas,
}: {
  grupo: GrupoDeSetor<InstalacaoDetalhada>
  porPaginas: boolean
}) {
  const total = grupo.itens.length
  const valor = grupo.itens.reduce((soma, i) => soma + i.valorMensalCentavos, 0)
  return (
    <div className="flex flex-wrap justify-between gap-x-4 rounded-md bg-fundo px-3 py-2">
      <h3 className="font-semibold">{grupo.setor ?? 'Sem setor'}</h3>
      <span className="text-suave tabular-nums">
        {total === 1 ? '1 impressora' : `${total} impressoras`}, {porPaginas && 'mín. '}
        {formatarReais(valor)}
      </span>
    </div>
  )
}

function Linha({ instalacao: i, agir }: Props & { instalacao: InstalacaoDetalhada }) {
  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
      <div className="min-w-56 flex-1">
        <p className="font-semibold">{i.impressora}</p>
        <p className="text-sm text-suave">
          Série {i.numeroSerie}
          {i.local && `, em ${i.local}`}, desde {formatarData(i.instaladaEm)}
        </p>
        {i.paginas && <p className="text-sm text-suave">{descreverFranquia(i.paginas)}</p>}
      </div>
      <span className="font-semibold tabular-nums">
        {i.paginas && 'mín. '}
        {formatarReais(i.valorMensalCentavos)}
      </span>
      <div className="-mx-2 flex">
        <Botao variante="discreto" className="!px-2" onClick={() => agir({ tipo: 'alterar', instalacao: i })}>
          Alterar
        </Botao>
        <Botao variante="discreto" className="!px-2" onClick={() => agir({ tipo: 'retirar', instalacao: i })}>
          Retirar
        </Botao>
      </div>
    </li>
  )
}

function descreverFranquia({ franquiaPb, franquiaCor, precoPb, precoCor }: CondicoesPaginas): string {
  const parte = (paginas: number, tipo: string, preco: number) =>
    `${paginas.toLocaleString('pt-BR')} ${tipo} incluídas, depois ${formatarPrecoPorPagina(preco)}`
  const pretoEBranco = parte(franquiaPb, 'P&B', precoPb)
  return franquiaCor || precoCor
    ? `${pretoEBranco}. ${parte(franquiaCor, 'coloridas', precoCor)}`
    : pretoEBranco
}
